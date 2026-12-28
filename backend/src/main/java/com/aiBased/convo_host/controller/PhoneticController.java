package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.*;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.OllamaPhoneticService;
import com.aiBased.convo_host.service.StudentManagementService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/phonetics")
public class PhoneticController {

    private final OllamaPhoneticService ollamaPhoneticService;
    private final StudentRepository studentRepository;
    private final StudentManagementService studentManagementService;

    public PhoneticController(
            OllamaPhoneticService ollamaPhoneticService,
            StudentRepository studentRepository,
            StudentManagementService studentManagementService) {
        this.ollamaPhoneticService = ollamaPhoneticService;
        this.studentRepository = studentRepository;
        this.studentManagementService = studentManagementService;
    }

    @GetMapping("/status")
    public ResponseEntity<OllamaStatusResponse> getStatus() {
        return ResponseEntity.ok(ollamaPhoneticService.getStatus());
    }

    @PostMapping("/generate")
    public ResponseEntity<PhoneticGenerateResponse> generatePhonetic(
            @RequestBody(required = false) PhoneticGenerateRequest request
    ) {
        if (request == null || request.legalName() == null || request.legalName().isBlank()) {
            throw new IllegalArgumentException("Graduate name is required.");
        }

        String legalName = request.legalName().trim();
        List<String> options = ollamaPhoneticService.generatePhoneticOptions(legalName);
        return ResponseEntity.ok(new PhoneticGenerateResponse(
                legalName,
                options.get(0),
                options,
                ollamaPhoneticService.getConfiguredModel()
        ));
    }

    @PostMapping("/students/{id}/generate")
    public ResponseEntity<StudentIntakeResponse> generateForStudent(
            @PathVariable Long id
    ) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new StudentManagementService.StudentNotFoundException("Student not found."));

        List<String> existingOptions = new ArrayList<>(
                StudentIntakeResponse.parsePhoneticOptions(student.getPhoneticOptions())
        );
        if (student.getPhoneticSpelling() != null
                && !student.getPhoneticSpelling().isBlank()
                && !existingOptions.contains(student.getPhoneticSpelling().trim())) {
            existingOptions.add(student.getPhoneticSpelling().trim());
        }

        List<String> options = ollamaPhoneticService.generatePhoneticOptions(student.getLegalName(), existingOptions);
        return ResponseEntity.ok(studentManagementService.updatePhoneticSpelling(id, options.get(0), options));
    }

    @PatchMapping("/students/{id}")
    public ResponseEntity<StudentIntakeResponse> updateStudentPhonetic(
            @PathVariable Long id,
            @RequestBody(required = false) UpdatePhoneticRequest request
    ) {
        String phonetic = request != null ? request.phoneticSpelling() : null;
        List<String> options = request != null ? request.phoneticOptions() : null;
        return ResponseEntity.ok(studentManagementService.updatePhoneticSpelling(id, phonetic, options));
    }

    @PostMapping("/batch-generate")
    public ResponseEntity<PhoneticBatchResponse> batchGenerate(
            @RequestBody(required = false) PhoneticBatchRequest request
    ) {
        List<Long> requestedIds = request != null ? request.studentIds() : null;
        String facultyFilter = (request != null && request.faculty() != null && !request.faculty().isBlank())
                ? request.faculty().trim()
                : null;
        boolean overwriteExisting = request != null && request.overwriteExisting();

        List<Student> targets;
        if (requestedIds != null && !requestedIds.isEmpty()) {
            targets = studentRepository.findAllById(requestedIds);
        } else {
            targets = studentRepository.findAll().stream()
                    .filter(s -> facultyFilter == null
                            || (s.getFaculty() != null && s.getFaculty().trim().equalsIgnoreCase(facultyFilter)))
                    .toList();
        }

        List<PhoneticBatchItemResult> results = new ArrayList<>(targets.size());
        int generatedCount = 0;
        int skippedCount = 0;
        int failedCount = 0;

        for (Student student : targets) {
            if (!overwriteExisting && student.hasPronunciation()) {
                skippedCount++;
                results.add(new PhoneticBatchItemResult(
                        student.getId(),
                        student.getStudentId(),
                        student.getLegalName(),
                        student.getPhoneticSpelling(),
                        StudentIntakeResponse.parsePhoneticOptions(student.getPhoneticOptions()),
                        PhoneticBatchItemResult.STATUS_SKIPPED,
                        "Already has phonetic spelling."
                ));
                continue;
            }

            try {
                List<String> existingOptions = new ArrayList<>(
                        StudentIntakeResponse.parsePhoneticOptions(student.getPhoneticOptions())
                );
                if (student.getPhoneticSpelling() != null
                        && !student.getPhoneticSpelling().isBlank()
                        && !existingOptions.contains(student.getPhoneticSpelling().trim())) {
                    existingOptions.add(student.getPhoneticSpelling().trim());
                }
                List<String> options = ollamaPhoneticService.generatePhoneticOptions(
                        student.getLegalName(),
                        overwriteExisting ? existingOptions : List.of()
                );
                studentManagementService.updatePhoneticSpelling(student.getId(), options.get(0), options);
                generatedCount++;
                results.add(new PhoneticBatchItemResult(
                        student.getId(),
                        student.getStudentId(),
                        student.getLegalName(),
                        options.get(0),
                        options,
                        PhoneticBatchItemResult.STATUS_GENERATED,
                        "Generated 3 phonetic spelling options."
                ));
            } catch (Exception e) {
                failedCount++;
                results.add(new PhoneticBatchItemResult(
                        student.getId(),
                        student.getStudentId(),
                        student.getLegalName(),
                        student.getPhoneticSpelling(),
                        StudentIntakeResponse.parsePhoneticOptions(student.getPhoneticOptions()),
                        PhoneticBatchItemResult.STATUS_FAILED,
                        e.getMessage()
                ));
            }
        }

        return ResponseEntity.ok(new PhoneticBatchResponse(
                targets.size(),
                generatedCount,
                skippedCount,
                failedCount,
                ollamaPhoneticService.getConfiguredModel(),
                results
        ));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleBadRequest(IllegalArgumentException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(StudentManagementService.StudentNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleNotFound(StudentManagementService.StudentNotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(OllamaPhoneticService.OllamaUnavailableException.class)
    public ResponseEntity<Map<String, String>> handleOllamaUnavailable(OllamaPhoneticService.OllamaUnavailableException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(OllamaPhoneticService.OllamaGenerationException.class)
    public ResponseEntity<Map<String, String>> handleOllamaGeneration(OllamaPhoneticService.OllamaGenerationException e) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(Map.of("message", e.getMessage()));
    }
}
