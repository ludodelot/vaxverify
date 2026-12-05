package com.predictor.app.service;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.List;


@Service
public class PromptService {

    private final RestClient ollama;

    public PromptService() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofMinutes(2));
        this.ollama = RestClient.builder().baseUrl("http://localhost:11434").requestFactory(factory).build();
    }

    record OllamaResponse(String response) {
    }

    public String applyModel(MultipartFile image, String txt) {

        try {
            String imageBase64 = Base64.getEncoder().encodeToString(image.getBytes());
            Map<String, Object> body = Map.of(

                    "model", "gemma4:12b",
                    "prompt", txt,
                    "images", List.of(imageBase64),
                    "stream", false

            );

            OllamaResponse res = ollama.post()
                    .uri("/api/generate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(OllamaResponse.class);

            if (res == null || res.response() == null) {
                throw new RestClientException("Empty response from model");   // -> 502
            }
            return res.response();

        } catch (IOException e) {

            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the uploaded image", e);
        }


    }
}
