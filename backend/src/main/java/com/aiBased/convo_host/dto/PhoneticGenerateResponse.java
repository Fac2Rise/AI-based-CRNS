package com.aiBased.convo_host.dto;

import java.util.List;

public record PhoneticGenerateResponse(
        String legalName,
        String phoneticSpelling,
        List<String> phoneticOptions,
        String model
) {
    public PhoneticGenerateResponse {
        phoneticOptions = phoneticOptions == null ? List.of() : List.copyOf(phoneticOptions);
    }
}
