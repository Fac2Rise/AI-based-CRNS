package com.aiBased.convo_host.dto;

import com.aiBased.convo_host.model.CeremonyStatus;

import java.time.LocalDateTime;

public record CeremonyRequest (
        String ceremonyName,
        LocalDateTime startTime,
        LocalDateTime endTime,
        CeremonyStatus status
){}
