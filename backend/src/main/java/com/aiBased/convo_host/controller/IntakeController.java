package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.EmbeddingService;
import com.aiBased.convo_host.service.PhotoStorageService;
import com.aiBased.convo_host.service.RedisPublisherService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;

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

    @PostMapping("/intake")
    public ResponseEntity<String> handlePhotoUpload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("studentId") String studentId
            //@RequestParam(value = "phoneticSpelling", required = false) String phoneticSpelling
    ) {

        try {
            Student student = studentRepository.findByStudentId(studentId);
            if (student == null) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Error: student not found.");
            }

            byte[] imageBytes = file.getBytes();

            // 1. Extract 512-d InsightFace embedding
            float[] embedding = embeddingService.requestFaceEmbedding(imageBytes, file.getOriginalFilename());

            // 2. Store photo in /storage/photos and persist refPhotoPath + embedding to PostgreSQL
            String refPhotoPath = photoStorageService.saveStudentPhoto(
                    student.getStudentId(),
                    file.getOriginalFilename(),
                    imageBytes
            );

//            if (phoneticSpelling != null && !phoneticSpelling.isBlank()) {
//                student.setPhoneticSpelling(phoneticSpelling.trim());
//            }
            student.setRefPhotoPath(refPhotoPath);
            student.setFaceEmbedding(embedding);
            student.setLastUpload(LocalDateTime.now());
            student.setIntakeReadiness(
                    Student.deriveIntakeReadiness(student.hasReferencePhotos(), student.hasPronunciation())
            );
            studentRepository.save(student);

            // 3. Notify Python CV worker via Redis
            //redisPublisherService.publishStudentAdded(student.getLegalName(), embedding);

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
