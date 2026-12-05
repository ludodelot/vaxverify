package com.predictor.app.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class PromptController {


    @PostMapping(value = "/api/booklet", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public String uploadPrompt(
            @RequestParam("image") MultipartFile image,
            @RequestParam("promptText") String text
    ) {


        return "";
    }


}
