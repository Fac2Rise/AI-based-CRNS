package com.aiBased.convo_host.dto;

import com.aiBased.convo_host.model.StudentFile;

import java.time.LocalDateTime;
import java.util.Locale;

public record StudentFileResponse(
        Long id,
        String fileName,
        String fileSize,
        Long fileSizeBytes,
        String contentType,
        String status,
        LocalDateTime uploadDate,
        Integer recordsProcessed,
        String errorMessage
) {
    public StudentFileResponse(
            Long id,
            String fileName,
            Long fileSizeBytes,
            String contentType,
            String status,
            LocalDateTime uploadDate,
            Integer recordsProcessed,
            String errorMessage
    ) {
        this(
                id,
                fileName,
                formatFileSize(fileSizeBytes),
                fileSizeBytes,
                contentType,
                status,
                uploadDate,
                recordsProcessed,
                errorMessage
        );
    }

    public static StudentFileResponse fromEntity(StudentFile entity) {
        return new StudentFileResponse(
                entity.getId(),
                entity.getFileName(),
                entity.getFileSize(),
                entity.getContentType(),
                entity.getStatus(),
                entity.getUploadDate(),
                entity.getRecordsProcessed(),
                entity.getErrorMessage()
        );
    }

    public static String formatFileSize(Long bytes) {
        if (bytes == null || bytes < 0) {
            return "0 B";
        }
        if (bytes < 1024) {
            return bytes + " B";
        }
        if (bytes < 1024 * 1024) {
            return String.format(Locale.US, "%.1f KB", bytes / 1024.0);
        }
        return String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0));
    }
}
