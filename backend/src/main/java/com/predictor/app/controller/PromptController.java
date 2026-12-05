package com.predictor.app.controller;

import com.predictor.app.service.PromptService;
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


    public PromptController(PromptService service) {
        this.service = service;
    }


    @PostMapping(value = "/api/booklet", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public String uploadPrompt(
            @RequestParam("image") MultipartFile image,
            @RequestParam("promptText") String text
    ) {

        if (image.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "image is empty");
        if (text.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "promptText is empty");


        service.applyModel( image , text);

        return "";
    }


}
