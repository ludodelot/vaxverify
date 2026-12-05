package com.predictor.app.controller;

import com.predictor.app.dto.BookletResult;
import com.predictor.app.service.PromptService;
import com.predictor.app.service.PromptTextValidator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * POST /api/booklet  (multipart/form-data)
 *   image      - 1..4 photos of the booklet pages (send the field several times for several pages)
 *   promptText - OPTIONAL hint, e.g. "page with the flu vaccinations". The reading instruction itself
 *                is fixed on the server (PromptService.PROMPT), so results do not depend on what is typed.
 */
@RestController
public class PromptController {

    private final PromptService service;
    private final PromptTextValidator validator;
    private final int maxPages;

    public PromptController(PromptService service, PromptTextValidator validator,
                            @Value("${booklet.max-pages:4}") int maxPages) {
        this.service = service;
        this.validator = validator;
        this.maxPages = maxPages;
    }

    @PostMapping(value = "/api/booklet", consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public BookletResult readBooklet(
            @RequestParam("image") List<MultipartFile> images,
            @RequestParam(value = "promptText", required = false) String hint
    ) {
        List<MultipartFile> photos = images.stream().filter(f -> !f.isEmpty()).toList();
        if (photos.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "image is empty");
        if (photos.size() > maxPages) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Too many photos: at most " + maxPages + " per request, got " + photos.size());
        }
        for (MultipartFile p : photos) {
            String type = p.getContentType();
            if (type == null || !type.startsWith("image/")) {
                throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                        "'" + p.getOriginalFilename() + "' must be a picture (image/jpeg, image/png, ...), got: " + type);
            }
        }
        String cleanHint = (hint == null || hint.isBlank()) ? null : validator.clean(hint);   // gibberish -> 400

        return service.readBooklet(photos, cleanHint);
    }
}
