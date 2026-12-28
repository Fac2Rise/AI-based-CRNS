package com.aiBased.convo_host.dto;

import java.util.List;

public record OllamaStatusResponse(
        boolean reachable,
        String baseUrl,
        String configuredModel,
        boolean modelAvailable,
        List<String> availableModels,
        String message
) {
}
