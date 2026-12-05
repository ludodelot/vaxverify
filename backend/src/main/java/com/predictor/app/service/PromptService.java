package com.predictor.app.service;

import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;

@Service
public class PromptService {

    private final RestClient ollama;

    public PromptService() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofMinutes(2));
        this.ollama = RestClient.builder().baseUrl("http://localhost:11434").requestFactory(factory).build();
    }

    public String applyModel(MultipartFile image, String txt) {


        return "";
    }
}
