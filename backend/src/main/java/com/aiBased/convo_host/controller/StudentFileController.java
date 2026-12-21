package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.StudentFileResponse;
import com.aiBased.convo_host.model.StudentFile;
import com.aiBased.convo_host.service.StudentFileService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/file")
public class StudentFileController {

    private static final MediaType ZIP_MEDIA_TYPE = MediaType.parseMediaType("application/zip");

    private final StudentFileService studentFileService;

    public StudentFileController(StudentFileService studentFileService) {
        this.studentFileService = studentFileService;
    }

    @PostMapping(value = "/upload-file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<StudentFileResponse> uploadStudentFile(@RequestParam("file") MultipartFile file) {
        StudentFileResponse response = studentFileService.processUpload(file);
        HttpStatus status = StudentFile.STATUS_FAILED.equals(response.status())
                ? HttpStatus.BAD_REQUEST
                : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(response);
    }

    @GetMapping
    public ResponseEntity<List<StudentFileResponse>> getRecentUploads() {
        return ResponseEntity.ok(studentFileService.getRecentUploads());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getFileMetadata(@PathVariable Long id) {
        return studentFileService.getFileMetadata(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(StudentFileController::notFoundResponse);
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<?> downloadFile(@PathVariable Long id) {
        return studentFileService.getFileForDownload(id)
                .filter(file -> file.getFileData() != null)
                .<ResponseEntity<?>>map(file -> attachmentResponse(
                        file.getFileData(),
                        file.getFileName(),
                        resolveMediaType(file.getContentType())
                ))
                .orElseGet(StudentFileController::notFoundResponse);
    }

    @GetMapping("/sample-zip")
    public ResponseEntity<byte[]> downloadSampleZip() {
        return attachmentResponse(
                studentFileService.getSampleZipBytes(),
                "sample_students.zip",
                ZIP_MEDIA_TYPE
        );
    }

    @ExceptionHandler(StudentFileService.FileValidationException.class)
    public ResponseEntity<Map<String, String>> handleFileValidation(StudentFileService.FileValidationException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(StudentFileService.FileSizeLimitExceededException.class)
    public ResponseEntity<Map<String, String>> handleFileSizeExceeded(StudentFileService.FileSizeLimitExceededException e) {
        return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleMaxUploadSizeExceeded(MaxUploadSizeExceededException e) {
        return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
                .body(Map.of("message", StudentFileService.MAX_FILE_SIZE_EXCEEDED_MESSAGE));
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<Map<String, String>> handleMissingFilePart(MissingServletRequestPartException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", "Required file part '" + e.getRequestPartName() + "' is missing."));
    }

    private static ResponseEntity<Map<String, String>> notFoundResponse() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", "Uploaded file not found."));
    }

    private static ResponseEntity<byte[]> attachmentResponse(byte[] data, String fileName, MediaType mediaType) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentLength(data.length);
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename(fileName, StandardCharsets.UTF_8)
                        .build()
        );
        return new ResponseEntity<>(data, headers, HttpStatus.OK);
    }

    private static MediaType resolveMediaType(String contentType) {
        if (contentType != null && !contentType.isBlank()) {
            try {
                return MediaType.parseMediaType(contentType);
            } catch (IllegalArgumentException ignored) {
                // Fall back to octet-stream
            }
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}
