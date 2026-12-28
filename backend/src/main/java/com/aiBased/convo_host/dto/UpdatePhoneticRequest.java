package com.aiBased.convo_host.dto;

import java.util.List;

public record UpdatePhoneticRequest(
        String phoneticSpelling,
        List<String> phoneticOptions
) {
    public UpdatePhoneticRequest(String phoneticSpelling) {
        this(phoneticSpelling, null);
    }
}
