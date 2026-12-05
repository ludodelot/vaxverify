package com.predictor.app.controller;

import com.predictor.app.service.PromptService;
import com.predictor.app.service.PromptTextValidator;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class PromptController {

    private final PromptService service;
    private final PromptTextValidator validator;

    public PromptController(PromptService service, PromptTextValidator validator) {
        this.service = service;
        this.validator = validator;
    }

    @PostMapping(value = "/api/booklet", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public String uploadPrompt(
            @RequestParam("image") MultipartFile image,
            @RequestParam("promptText") String text
    ) {
        if (image.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "image is empty");
        String type = image.getContentType();
        if (type == null || !type.startsWith("image/")) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "image must be a picture (image/jpeg, image/png, ...), got: " + type);
        }
        String prompt = validator.clean(text);   // trims + rejects gibberish (400)

        return service.applyModel(image, prompt);
    }
}
