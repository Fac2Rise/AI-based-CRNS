package com.aiBased.convo_host.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;

@Service
public class PhotoStorageService {

    private static final String PHOTOS_DIR = "photos/";
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png", ".webp");

    private final Path storageRoot;

    @Autowired
    public PhotoStorageService(@Value("${app.storage.dir:}") String configuredStorageDir) {
        this(resolveStorageRoot(configuredStorageDir));
    }

    PhotoStorageService(Path storageRoot) {
        this.storageRoot = storageRoot.toAbsolutePath().normalize();
    }

    public String savePhotoAtRelativePath(String relativePath, byte[] imageBytes) {
        if (imageBytes == null || imageBytes.length == 0) {
            throw new IllegalArgumentException("Photo content cannot be empty.");
        }

        String normalized = normalizeRelativePath(relativePath);
        if (!normalized.toLowerCase(Locale.ROOT).startsWith(PHOTOS_DIR)) {
            throw new IllegalArgumentException("Photo path must be inside the 'photos/' folder: " + relativePath);
        }

        Path photosRoot = storageRoot.resolve("photos").normalize();
        Path target = storageRoot.resolve(normalized).normalize();
        if (!target.startsWith(photosRoot)) {
            throw new IllegalArgumentException("Invalid photo path: " + relativePath);
        }

        try {
            Files.createDirectories(target.getParent());
            Files.write(target, imageBytes);
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to store photo at " + normalized, e);
        }

        return normalized;
    }

    public String saveStudentPhoto(String studentId, String originalFilename, byte[] imageBytes) {
        if (studentId == null || studentId.isBlank()) {
            throw new IllegalArgumentException("studentId is required to store a student photo.");
        }
        String safeStudentId = studentId.trim().replaceAll("[^a-zA-Z0-9._-]", "_");
        String extension = extractSafeExtension(originalFilename);
        return savePhotoAtRelativePath(PHOTOS_DIR + safeStudentId + extension, imageBytes);
    }

    public Path resolve(String relativePath) {
        String normalized = normalizeRelativePath(relativePath);
        Path target = storageRoot.resolve(normalized).normalize();
        if (!target.startsWith(storageRoot)) {
            throw new IllegalArgumentException("Invalid storage path: " + relativePath);
        }
        return target;
    }

    private static Path resolveStorageRoot(String configuredStorageDir) {
        if (configuredStorageDir != null && !configuredStorageDir.isBlank()) {
            return Path.of(configuredStorageDir).toAbsolutePath().normalize();
        }
        Path cwd = Path.of("").toAbsolutePath().normalize();
        Path fileName = cwd.getFileName();
        if (fileName != null && "backend".equalsIgnoreCase(fileName.toString()) && cwd.getParent() != null) {
            return cwd.getParent().resolve("storage").normalize();
        }
        return cwd.resolve("storage").normalize();
    }

    private static String normalizeRelativePath(String rawPath) {
        if (rawPath == null || rawPath.isBlank()) {
            throw new IllegalArgumentException("Photo path is required.");
        }
        String normalized = rawPath.replace('\\', '/').trim();
        while (normalized.startsWith("./")) {
            normalized = normalized.substring(2);
        }
        while (normalized.startsWith("/")) {
            normalized = normalized.substring(1);
        }
        for (String segment : normalized.split("/")) {
            if ("..".equals(segment) || segment.isEmpty()) {
                throw new IllegalArgumentException("Invalid photo path: " + rawPath);
            }
        }
        return normalized;
    }

    private static String extractSafeExtension(String originalFilename) {
        if (originalFilename != null) {
            int dotIdx = originalFilename.lastIndexOf('.');
            if (dotIdx >= 0) {
                String ext = originalFilename.substring(dotIdx).trim().toLowerCase(Locale.ROOT);
                if (ALLOWED_EXTENSIONS.contains(ext)) {
                    return ext;
                }
            }
        }
        return ".jpg";
    }
}
