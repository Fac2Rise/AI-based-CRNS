package com.aiBased.convo_host.dto;

import com.aiBased.convo_host.model.Student;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;

public record StudentIntakeResponse(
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
    public StudentIntakeResponse {
        if (intakeReadiness == null || intakeReadiness.isBlank()) {
            intakeReadiness = Student.deriveIntakeReadiness(hasReferencePhotos, hasPronunciation);
        }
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
                hasPronunciation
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
                hasPronunciation
        );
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
