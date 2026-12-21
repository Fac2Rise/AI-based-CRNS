package com.aiBased.convo_host.dto;

public record UpdateStudentRequest(
        String studentName,
        String matricNumber,
        String programme,
        String faculty,
        String intakeReadiness
) {
}
