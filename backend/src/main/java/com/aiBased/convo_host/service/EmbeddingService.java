package com.aiBased.convo_host.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class EmbeddingService {

    private final RestClient restClient;

    public EmbeddingService(@Value("${vision.service.url:http://localhost:8000}") String visionUrl) {
        this.restClient = RestClient.create(visionUrl);
    }

    public float[] requestFaceEmbedding(byte[] photoBytes, String filename) {
        // Notice getFilename() has a lowercase 'n' to properly override Spring Resource
        ByteArrayResource fileResource = new ByteArrayResource(photoBytes) {
            @Override
            public String getFilename() {
                return (filename != null && !filename.isBlank()) ? filename : "student.jpg";
            }
        };

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", fileResource);

        Map<String, List<Double>> response = restClient.post()
                .uri("/api/students/extract-embedding")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(body)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, List<Double>>>() {});

        if (response == null || !response.containsKey("embedding")) {
            throw new IllegalStateException("Failed to extract embedding from vision service.");
        }

        List<Double> values = response.get("embedding");
        float[] vector = new float[values.size()];
        for (int i = 0; i < values.size(); i++) {
            vector[i] = values.get(i).floatValue();
        }
        return vector;
    }
}
