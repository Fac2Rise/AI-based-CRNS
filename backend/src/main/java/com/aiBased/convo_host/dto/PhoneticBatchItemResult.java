package com.aiBased.convo_host.dto;

import java.util.List;

public record PhoneticBatchItemResult(
        Long id,
        String matricNumber,
        String studentName,
        String phoneticSpelling,
        List<String> phoneticOptions,
        String status,
        String message
) {
    public static final String STATUS_GENERATED = "GENERATED";
    public static final String STATUS_SKIPPED = "SKIPPED";
    public static final String STATUS_FAILED = "FAILED";

    public PhoneticBatchItemResult {
        phoneticOptions = phoneticOptions == null ? List.of() : List.copyOf(phoneticOptions);
    }
}
