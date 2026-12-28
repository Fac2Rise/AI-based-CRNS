package com.aiBased.convo_host.dto;

import java.util.List;

public record PhoneticBatchResponse(
        int totalProcessed,
        int generatedCount,
        int skippedCount,
        int failedCount,
        String model,
        List<PhoneticBatchItemResult> results
) {
}
