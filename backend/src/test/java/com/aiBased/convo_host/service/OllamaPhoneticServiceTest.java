package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.OllamaStatusResponse;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class OllamaPhoneticServiceTest {

    private HttpServer server;

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private String startStubServer(int statusCode, String responseBody, AtomicReference<String> capturedRequestBody) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            if (capturedRequestBody != null) {
                capturedRequestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            }
            byte[] bytes = responseBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(statusCode, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private String startSequentialStubServer(List<String> responseBodies, List<String> capturedRequests) throws Exception {
        AtomicInteger counter = new AtomicInteger(0);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            String req = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (capturedRequests != null) {
                capturedRequests.add(req);
            }
            int idx = Math.min(counter.getAndIncrement(), responseBodies.size() - 1);
            byte[] bytes = responseBodies.get(idx).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @Test
    void generatePhoneticOptions_parsesThreeStructuredJsonOptions() throws Exception {
        AtomicReference<String> requestBody = new AtomicReference<>();
        String ollamaResponse = """
                {
                  "model": "qwen2.5:7b",
                  "message": {
                    "role": "assistant",
                    "content": "{\\"options\\": [\\"NOO-rool AYN BIN-tee moh-HAM-mad FOW-zee\\", \\"noo-ROOL AH-een BIN-tee mo-HAH-mad FOW-zee\\", \\"Noorul Ayn Binti Mohammad Fowzee\\"]}"
                  },
                  "done": true
                }
                """;
        String baseUrl = startStubServer(200, ollamaResponse, requestBody);

        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        List<String> result = service.generatePhoneticOptions("Nurul Ain binti Mohd Fauzi");

        assertEquals(3, result.size());
        assertEquals("NOO-rool AYN BIN-tee moh-HAM-mad FOW-zee", result.get(0));
        assertEquals("noo-ROOL AH-een BIN-tee mo-HAH-mad FOW-zee", result.get(1));
        assertEquals("Noorul Ayn Binti Mohammad Fowzee", result.get(2));
        assertTrue(requestBody.get().contains("qwen2.5:7b"));
        assertTrue(requestBody.get().contains("Nurul Ain binti Mohd Fauzi"));
    }

    @Test
    void generatePhoneticOptions_retriesWhenOllamaReturnsDuplicatesAndReturnsThreeDistinct() throws Exception {
        List<String> requests = new ArrayList<>();
        String duplicateFirst = """
                {
                  "model": "qwen2.5:7b",
                  "message": {
                    "role": "assistant",
                    "content": "{\\"options\\": [\\"SIM-on CHONG yoo\\", \\"SIM-on CHONG yoo\\", \\"SIM-on CHONG yoo\\"]}"
                  },
                  "done": true
                }
                """;
        String distinctRetry = """
                {
                  "model": "qwen2.5:7b",
                  "message": {
                    "role": "assistant",
                    "content": "{\\"options\\": [\\"SY-mun CHONG YEW\\", \\"Sigh-mon Chong Yoo\\", \\"SIM-on CHONG yoo\\"]}"
                  },
                  "done": true
                }
                """;
        String baseUrl = startSequentialStubServer(List.of(duplicateFirst, distinctRetry), requests);

        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        List<String> result = service.generatePhoneticOptions("Simon Chong Yu");

        assertEquals(2, requests.size());
        assertTrue(requests.get(1).contains("SIM-on CHONG yoo"));
        assertEquals(List.of("SIM-on CHONG yoo", "SY-mun CHONG YEW", "Sigh-mon Chong Yoo"), result);
    }

    @Test
    void generatePhoneticOptions_passesPreviousOptionsOnRegenerate() throws Exception {
        AtomicReference<String> requestBody = new AtomicReference<>();
        String ollamaResponse = """
                {
                  "model": "qwen2.5:7b",
                  "message": {
                    "role": "assistant",
                    "content": "{\\"options\\": [\\"SY-mun CHONG YOO\\", \\"SAI-muhn CHONG YEW\\", \\"Sigh-mon Chong Yoo\\"]}"
                  },
                  "done": true
                }
                """;
        String baseUrl = startStubServer(200, ollamaResponse, requestBody);

        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        List<String> result = service.generatePhoneticOptions("Simon Chong Yu", List.of("SIM-on CHONG yoo"));

        assertEquals(3, result.size());
        assertTrue(requestBody.get().contains("Do NOT repeat these existing spellings"));
        assertTrue(requestBody.get().contains("SIM-on CHONG yoo"));
    }

    @Test
    void generatePhoneticOptions_handlesNumberedLineFallback() throws Exception {
        String ollamaResponse = """
                {
                  "model": "qwen2.5:7b",
                  "message": {
                    "role": "assistant",
                    "content": "1. TAHN WAY MING\\n2. TAHN WEY MING\\n3. TAN WAY MING"
                  },
                  "done": true
                }
                """;
        String baseUrl = startStubServer(200, ollamaResponse, null);

        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        List<String> result = service.generatePhoneticOptions("Tan Wei Ming");
        assertEquals(List.of("TAHN WAY MING", "TAHN WEY MING", "TAN WAY MING"), result);
    }

    @Test
    void generatePhoneticOptions_emptyContent_throwsGenerationException() throws Exception {
        String ollamaResponse = """
                {
                  "model": "qwen2.5:7b",
                  "message": {
                    "role": "assistant",
                    "content": "{\\"options\\": []}"
                  },
                  "done": true
                }
                """;
        String baseUrl = startStubServer(200, ollamaResponse, null);

        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        assertThrows(OllamaPhoneticService.OllamaGenerationException.class,
                () -> service.generatePhoneticOptions("Tan Wei Ming"));
    }

    @Test
    void generatePhoneticOptions_blankName_throwsBadRequest() {
        OllamaPhoneticService service = new OllamaPhoneticService("http://127.0.0.1:1", "qwen2.5:7b", 10, JsonMapper.builder().build());

        assertThrows(IllegalArgumentException.class, () -> service.generatePhoneticOptions("   "));
    }

    @Test
    void generatePhoneticOptions_ollamaErrorStatus_throwsGenerationException() throws Exception {
        String baseUrl = startStubServer(404, "{\"error\":\"model 'qwen2.5:7b' not found\"}", null);
        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        OllamaPhoneticService.OllamaGenerationException ex = assertThrows(
                OllamaPhoneticService.OllamaGenerationException.class,
                () -> service.generatePhoneticOptions("Ahmad")
        );
        assertTrue(ex.getMessage().contains("not found"));
    }

    @Test
    void getStatus_reportsInstalledModel() throws Exception {
        String tagsResponse = """
                {
                  "models": [
                    {"name": "qwen2.5:7b"},
                    {"name": "llama3.2:latest"}
                  ]
                }
                """;
        String baseUrl = startStubServer(200, tagsResponse, null);
        OllamaPhoneticService service = new OllamaPhoneticService(baseUrl, "qwen2.5:7b", 15, JsonMapper.builder().build());

        OllamaStatusResponse status = service.getStatus();

        assertTrue(status.reachable());
        assertTrue(status.modelAvailable());
        assertEquals("qwen2.5:7b", status.configuredModel());
        assertEquals(2, status.availableModels().size());
    }
}
