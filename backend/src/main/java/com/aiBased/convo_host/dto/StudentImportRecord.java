package com.aiBased.convo_host.dto;

public record StudentImportRecord(
        String studentId,
        String legalName,
        String degree,
        String username,
        String password,
        String faculty,
        String refPhotoPath,
        byte[] refPhoto
) {
    public StudentImportRecord(
            String studentId,
            String legalName,
            String degree,
            String username,
            String password,
            String faculty
    ) {
        this(studentId, legalName, degree, username, password, faculty, null, null);
    }

    public StudentImportRecord withRefPhoto(byte[] photoBytes) {
        return new StudentImportRecord(
                studentId,
                legalName,
                degree,
                username,
                password,
                faculty,
                refPhotoPath,
                photoBytes
        );
    }
}
