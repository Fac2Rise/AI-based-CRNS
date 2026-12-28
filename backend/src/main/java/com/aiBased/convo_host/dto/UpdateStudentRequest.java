package com.aiBased.convo_host.dto;

import java.util.List;

public record UpdateStudentRequest(
        String studentName,
        String matricNumber,
        String programme,
        String faculty,
        String intakeReadiness,
        String phoneticSpelling,
        List<String> phoneticOptions
) {
    public UpdateStudentRequest(
            String studentName,
            String matricNumber,
            String programme,
            String faculty,
            String intakeReadiness
    ) {
        this(studentName, matricNumber, programme, faculty, intakeReadiness, null, null);
    }

    public UpdateStudentRequest(
            String studentName,
            String matricNumber,
            String programme,
            String faculty,
            String intakeReadiness,
            String phoneticSpelling
    ) {
        this(studentName, matricNumber, programme, faculty, intakeReadiness, phoneticSpelling, null);
    }
}
