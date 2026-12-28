package com.aiBased.convo_host.dto;

import java.util.List;

public record PhoneticBatchRequest(
        List<Long> studentIds,
        String faculty,
        boolean overwriteExisting
) {
}
