package com.aiBased.convo_host.dto;

import com.aiBased.convo_host.model.Student;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

public record StudentIntakeResponse(
        Long id,
        String matricNumber,
        String studentName,
        String programme,
        String faculty,
        String intakeReadiness,
        LocalDateTime lastUpload,
        boolean hasReferencePhotos,
        boolean hasPronunciation,
        String phoneticSpelling,
        List<String> phoneticOptions
) {
    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

    public StudentIntakeResponse(
            Long id,
            String matricNumber,
            String studentName,
            String programme,
            String faculty,
            String intakeReadiness,
            LocalDateTime lastUpload,
            boolean hasReferencePhotos,
            boolean hasPronunciation
    ) {
        this(
                id,
                matricNumber,
                studentName,
                programme,
                faculty,
                intakeReadiness,
                lastUpload,
                hasReferencePhotos,
                hasPronunciation,
                null,
                List.of()
        );
    }

    public StudentIntakeResponse(
            Long id,
            String matricNumber,
            String studentName,
            String programme,
            String faculty,
            String intakeReadiness,
            LocalDateTime lastUpload,
            boolean hasReferencePhotos,
            boolean hasPronunciation,
            String phoneticSpelling
    ) {
        this(
                id,
                matricNumber,
                studentName,
                programme,
                faculty,
                intakeReadiness,
                lastUpload,
                hasReferencePhotos,
                hasPronunciation,
                phoneticSpelling,
                List.of()
        );
    }

    public StudentIntakeResponse {
        if (intakeReadiness == null || intakeReadiness.isBlank()) {
            intakeReadiness = Student.deriveIntakeReadiness(hasReferencePhotos, hasPronunciation);
        }
        phoneticOptions = phoneticOptions == null ? List.of() : List.copyOf(phoneticOptions);
    }

    public static StudentIntakeResponse fromEntity(Student student) {
        boolean hasPhotos = student.hasReferencePhotos();
        boolean hasPronunciation = student.hasPronunciation();
        return new StudentIntakeResponse(
                student.getId(),
                student.getStudentId(),
                student.getLegalName(),
                student.getDegree(),
                student.getFaculty(),
                student.getIntakeReadiness(),
                student.getLastUpload(),
                hasPhotos,
                hasPronunciation,
                student.getPhoneticSpelling(),
                parsePhoneticOptions(student.getPhoneticOptions())
        );
    }

    public static StudentIntakeResponse fromProjection(StudentIntakeProjection projection) {
        boolean hasPhotos = Boolean.TRUE.equals(projection.getHasReferencePhotos());
        boolean hasPronunciation = Boolean.TRUE.equals(projection.getHasPronunciation());
        return new StudentIntakeResponse(
                projection.getId(),
                projection.getMatricNumber(),
                projection.getStudentName(),
                projection.getProgramme(),
                projection.getFaculty(),
                projection.getIntakeReadiness(),
                toLocalDateTime(projection.getLastUpload()),
                hasPhotos,
                hasPronunciation,
                projection.getPhoneticSpelling(),
                parsePhoneticOptions(projection.getPhoneticOptions())
        );
    }

    public static List<String> parsePhoneticOptions(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return List.of();
        }
        try {
            JsonNode node = JSON_MAPPER.readTree(rawJson);
            if (!node.isArray()) {
                return List.of();
            }
            List<String> options = new ArrayList<>();
            for (JsonNode item : node) {
                String value = item.asString("").trim();
                if (!value.isEmpty()) {
                    options.add(value);
                }
            }
            return List.copyOf(options);
        } catch (JacksonException e) {
            return List.of();
        }
    }

    public static String serializePhoneticOptions(List<String> options) {
        if (options == null || options.isEmpty()) {
            return null;
        }
        List<String> cleaned = options.stream()
                .filter(item -> item != null && !item.isBlank())
                .map(String::trim)
                .distinct()
                .limit(3)
                .toList();
        if (cleaned.isEmpty()) {
            return null;
        }
        try {
            return JSON_MAPPER.writeValueAsString(cleaned);
        } catch (JacksonException e) {
            return null;
        }
    }

    private static LocalDateTime toLocalDateTime(Object raw) {
        if (raw == null) {
            return null;
        }
        if (raw instanceof LocalDateTime ldt) {
            return ldt;
        }
        if (raw instanceof Timestamp ts) {
            return ts.toLocalDateTime();
        }
        if (raw instanceof OffsetDateTime odt) {
            return odt.toLocalDateTime();
        }
        if (raw instanceof Instant instant) {
            return LocalDateTime.ofInstant(instant, ZoneId.systemDefault());
        }
        return LocalDateTime.parse(raw.toString());
    }
}
