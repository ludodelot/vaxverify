package com.predictor.app.controller;

import com.predictor.app.service.PromptTextValidator.InvalidPromptException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.net.SocketTimeoutException;

/**
 * Turns every failure into a clear JSON answer (RFC 9457 "problem detail") with the right status,
 * instead of a bare "500 Internal Server Error". Stack traces stay in the server log only.
 * <p>
 * The parent class already maps Spring's own web errors to the right status (404 unknown URL,
 * 405 wrong method, 415 wrong content type, ResponseStatusException, ...); we only override the
 * messages that the client should understand and add the model (Ollama) errors.
 */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);
    private static final String FIELDS_HINT =
            "Send multipart/form-data with the fields 'image' (file) and 'promptText' (text).";

    // ---------- client mistakes (4xx) ----------

    @ExceptionHandler(InvalidPromptException.class)
    ProblemDetail invalidPrompt(InvalidPromptException e) {
        return problem(HttpStatus.BAD_REQUEST, "Invalid prompt", e.getMessage());
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestParameter(
            MissingServletRequestParameterException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(problem(HttpStatus.BAD_REQUEST, "Missing field",
                FIELDS_HINT + " Missing: '" + ex.getParameterName() + "'."));
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestPart(
            MissingServletRequestPartException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(problem(HttpStatus.BAD_REQUEST, "Missing field",
                FIELDS_HINT + " Missing: '" + ex.getRequestPartName() + "'."));
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(problem(HttpStatus.CONTENT_TOO_LARGE, "Image too large",
                "Upload too large: at most 10 MB per photo and 40 MB in total. Please send smaller or more compressed photos."));
    }

    // ---------- the local model (Ollama) failed ----------

    @ExceptionHandler(HttpStatusCodeException.class)
    ProblemDetail modelError(HttpStatusCodeException e) {
        log.warn("Ollama answered {}: {}", e.getStatusCode(), e.getResponseBodyAsString());
        if (e.getStatusCode().value() == 404) {
            return problem(HttpStatus.SERVICE_UNAVAILABLE, "Model not installed",
                    "The vision model is not installed in Ollama. Run: ollama pull <model name>.");
        }
        return problem(HttpStatus.BAD_GATEWAY, "Model error",
                "The local model returned an error (" + e.getStatusCode().value() + "). Try again.");
    }

    @ExceptionHandler(ResourceAccessException.class)
    ProblemDetail modelUnreachable(ResourceAccessException e) {
        if (e.getCause() instanceof SocketTimeoutException) {
            log.warn("Ollama timed out", e);
            return problem(HttpStatus.GATEWAY_TIMEOUT, "Model timeout",
                    "The local model took too long to answer. Try again (the first request after start is slower).");
        }
        log.warn("Ollama not reachable", e);
        return problem(HttpStatus.SERVICE_UNAVAILABLE, "Model not reachable",
                "Cannot reach Ollama on localhost:11434. Is it running? Start it with: ollama serve");
    }

    @ExceptionHandler(RestClientException.class)
    ProblemDetail modelBadAnswer(RestClientException e) {
        log.warn("Unreadable answer from Ollama", e);
        return problem(HttpStatus.BAD_GATEWAY, "Model error", "The local model returned an answer we could not read.");
    }

    // ---------- anything else: still 500, but explained and logged ----------

    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception e) {
        log.error("Unexpected error", e);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error",
                "Something went wrong on the server. The details are in the server log.");
    }

    private static ProblemDetail problem(HttpStatusCode status, String title, String detail) {
        ProblemDetail p = ProblemDetail.forStatusAndDetail(status, detail);
        p.setTitle(title);
        return p;
    }

    private static ResponseEntity<Object> respond(ProblemDetail p) {
        return ResponseEntity.status(p.getStatus()).body(p);
    }
}
