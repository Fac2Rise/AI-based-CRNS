package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.ActiveEmbeddingProjection;
import com.aiBased.convo_host.dto.StudentIntakeResponse;
import com.aiBased.convo_host.dto.UpdateReadinessRequest;
import com.aiBased.convo_host.dto.UpdateStudentRequest;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.model.StudentEmbeddingDTO;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.StudentManagementService;
import com.aiBased.convo_host.util.VectorConverter;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/students")
public class StudentController {

    private static final VectorConverter VECTOR_CONVERTER = new VectorConverter();

    private final StudentRepository studentRepository;
    private final StudentManagementService studentManagementService;
    private final PasswordEncoder passwordEncoder;

    public StudentController(
            StudentRepository studentRepository,
            StudentManagementService studentManagementService,
            PasswordEncoder passwordEncoder) {
        this.studentRepository = studentRepository;
        this.studentManagementService = studentManagementService;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    public ResponseEntity<List<StudentIntakeResponse>> getStudents(
            @RequestParam(value = "faculty", required = false) String faculty,
            @RequestParam(value = "intakeReadiness", required = false) String intakeReadiness
    ) {
        return ResponseEntity.ok(studentManagementService.getStudentIntakeRecords(faculty, intakeReadiness));
    }

    @PostMapping
    public ResponseEntity<StudentIntakeResponse> createStudent(
            @RequestBody(required = false) UpdateStudentRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(studentManagementService.createStudent(request));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<StudentIntakeResponse> createStudentWithPhoto(
            @RequestParam("studentName") String studentName,
            @RequestParam("matricNumber") String matricNumber,
            @RequestParam(value = "programme", required = false) String programme,
            @RequestParam(value = "faculty", required = false) String faculty,
            @RequestParam(value = "intakeReadiness", required = false) String intakeReadiness,
            @RequestParam(value = "phoneticSpelling", required = false) String phoneticSpelling,
            @RequestPart(value = "file", required = false) MultipartFile file
    ) throws IOException {
        UpdateStudentRequest request = new UpdateStudentRequest(
                studentName,
                matricNumber,
                programme,
                faculty,
                intakeReadiness,
                phoneticSpelling
        );

        String photoFilename = null;
        byte[] photoBytes = null;
        if (file != null && !file.isEmpty()) {
            String contentType = file.getContentType();
            if (contentType != null && !contentType.isBlank()
                    && !MediaType.IMAGE_JPEG_VALUE.equalsIgnoreCase(contentType)
                    && !MediaType.IMAGE_PNG_VALUE.equalsIgnoreCase(contentType)) {
                throw new IllegalArgumentException("Reference photo must be a JPG or PNG image.");
            }
            photoFilename = file.getOriginalFilename();
            photoBytes = file.getBytes();
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(studentManagementService.createStudent(request, photoFilename, photoBytes));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getStudent(@PathVariable Long id) {
        return studentManagementService.getStudentIntakeRecord(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("message", "Student not found.")));
    }

    @PatchMapping("/{id}/readiness")
    public ResponseEntity<StudentIntakeResponse> updateIntakeReadiness(
            @PathVariable Long id,
            @RequestBody(required = false) UpdateReadinessRequest request
    ) {
        String nextStatus = request != null ? request.intakeReadiness() : null;
        return ResponseEntity.ok(studentManagementService.updateIntakeReadiness(id, nextStatus));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteStudent(@PathVariable Long id) {
        studentManagementService.deleteStudent(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<StudentIntakeResponse> updateStudent(
            @PathVariable Long id,
            @RequestBody(required = false) UpdateStudentRequest request
    ) {
        return ResponseEntity.ok(studentManagementService.updateStudent(id, request));
    }


    /**
     * Startup sync endpoint for the Python Computer Vision worker.
     * Returns all registered student names and their 512-d normalized face vectors.
     */
    @GetMapping("/active-embeddings")
    public ResponseEntity<List<StudentEmbeddingDTO>> getActiveEmbeddings() {
        List<ActiveEmbeddingProjection> students = studentRepository.findStudentsWithEmbeddings();

        List<StudentEmbeddingDTO> response = students.stream()
                .map(student -> new StudentEmbeddingDTO(
                        student.getStudentName(),
                        VECTOR_CONVERTER.convertToEntityAttribute(student.getEmbedding())
                ))
                .toList();

        return ResponseEntity.ok(response);
    }

    @PostMapping("/save-student")
    public Student newStudent(@RequestBody Student newStudent) {
        String password = newStudent.getPassword();
        if (password == null || password.isBlank()) {
            password = "password123";
        }

        newStudent.setPassword(passwordEncoder.encode(password));

        if (newStudent.getIntakeReadiness() == null || newStudent.getIntakeReadiness().isBlank()) {
            newStudent.setIntakeReadiness(
                    Student.deriveIntakeReadiness(newStudent.hasReferencePhotos(), newStudent.hasPronunciation())
            );
        }

        return studentRepository.save(newStudent);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(StudentManagementService.StudentNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleStudentNotFound(StudentManagementService.StudentNotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", e.getMessage()));
    }
}
