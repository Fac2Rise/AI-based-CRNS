package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.StudentIntakeResponse;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.EmbeddingService;
import com.aiBased.convo_host.service.PhotoStorageService;
import com.aiBased.convo_host.service.RedisPublisherService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/students")
public class IntakeController {

    private final StudentRepository studentRepository;
    private final EmbeddingService embeddingService;
    private final RedisPublisherService redisPublisherService;
    private final PhotoStorageService photoStorageService;

    public IntakeController(
            StudentRepository studentRepository,
            EmbeddingService embeddingService,
            RedisPublisherService redisPublisherService,
            PhotoStorageService photoStorageService) {
        this.studentRepository = studentRepository;
        this.embeddingService = embeddingService;
        this.redisPublisherService = redisPublisherService;
        this.photoStorageService = photoStorageService;
    }

    @GetMapping("/me/intake")
    public ResponseEntity<?> getMyIntake(Authentication authentication) {
        if (authentication == null || authentication.getName() == null || authentication.getName().isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Unauthorized."));
        }
        String principal = authentication.getName();
        Optional<Student> studentOpt = studentRepository.findByUsername(principal);
        if (studentOpt.isEmpty()) {
            studentOpt = Optional.ofNullable(studentRepository.findByStudentId(principal));
        }
        return studentOpt
                .<ResponseEntity<?>>map(student -> ResponseEntity.ok(StudentIntakeResponse.fromEntity(student)))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("message", "Student profile not found.")));
    }

    @PostMapping("/intake")
    public ResponseEntity<String> handlePhotoUpload(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam("studentId") String studentId,
            @RequestParam(value = "phoneticSpelling", required = false) String phoneticSpelling,
            @RequestParam(value = "phoneticOptions", required = false) String phoneticOptionsJson
    ) {

        try {
            boolean hasPhoto = file != null && !file.isEmpty();
            boolean hasPhonetic = phoneticSpelling != null && !phoneticSpelling.isBlank();

            if (!hasPhoto && !hasPhonetic) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body("Please provide a reference photo or phonetic spelling.");
            }

            Student student = studentRepository.findByStudentId(studentId);
            if (student == null) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Error: student not found.");
            }

            if (hasPhoto) {
                byte[] imageBytes = file.getBytes();

                // 1. Extract 512-d InsightFace embedding
                float[] embedding = embeddingService.requestFaceEmbedding(imageBytes, file.getOriginalFilename());

                // 2. Store photo in /storage/photos and persist refPhotoPath + embedding to PostgreSQL
                String refPhotoPath = photoStorageService.saveStudentPhoto(
                        student.getStudentId(),
                        file.getOriginalFilename(),
                        imageBytes
                );

                student.setRefPhotoPath(refPhotoPath);
                student.setFaceEmbedding(embedding);
                student.setLastUpload(LocalDateTime.now());
            }

            if (hasPhonetic) {
                student.setPhoneticSpelling(phoneticSpelling.trim());
            }
            if (phoneticOptionsJson != null && !phoneticOptionsJson.isBlank()) {
                var parsedOptions = StudentIntakeResponse.parsePhoneticOptions(phoneticOptionsJson);
                if (!parsedOptions.isEmpty()) {
                    student.setPhoneticOptions(StudentIntakeResponse.serializePhoneticOptions(parsedOptions));
                }
            }

            if (!Student.READINESS_READY.equals(student.getIntakeReadiness())) {
                student.setIntakeReadiness(
                        Student.deriveIntakeReadiness(student.hasReferencePhotos(), student.hasPronunciation())
                );
            }
            studentRepository.save(student);

            if (hasPhoto && hasPhonetic) {
                return ResponseEntity.ok("Reference photo and phonetic spelling saved successfully.");
            }
            if (hasPhonetic) {
                return ResponseEntity.ok("Phonetic spelling saved successfully.");
            }
            return ResponseEntity.ok("Photo uploaded, embedding saved, and synced to live camera.");
        } catch (ResourceAccessException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body("Vision service is unavailable. Please ensure the Python vision worker is running on port 8000.");
        } catch (RestClientResponseException e) {
            String responseBody = e.getResponseBodyAsString();
            String message = (responseBody != null && !responseBody.isBlank())
                    ? responseBody
                    : e.getMessage();
            return ResponseEntity.status(e.getStatusCode())
                    .body("Face embedding extraction failed: " + message);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("Upload failed: " + e.getMessage());
        }
    }
}
