package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.StudentIntakeResponse;
import com.aiBased.convo_host.dto.UpdateStudentRequest;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Service
public class StudentManagementService {

    private static final String DEFAULT_STUDENT_PASSWORD = "password123";
    private static final Set<String> ALLOWED_PHOTO_EXTENSIONS = Set.of(".jpg", ".jpeg", ".png");

    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final PhotoStorageService photoStorageService;

    public StudentManagementService(
            StudentRepository studentRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            PhotoStorageService photoStorageService) {
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.photoStorageService = photoStorageService;
    }

    @Transactional(readOnly = true)
    public List<StudentIntakeResponse> getStudentIntakeRecords(String faculty, String intakeReadiness) {
        String facultyFilter = trimToNull(faculty);
        String readinessFilter = trimToNull(intakeReadiness);

        if (readinessFilter != null && !Student.isValidIntakeReadiness(readinessFilter)) {
            throw new IllegalArgumentException(
                    "Invalid intakeReadiness filter '" + readinessFilter + "'. Allowed values: Ready, In Progress, Needs Review, Not Started."
            );
        }

        return studentRepository.findAllIntakeRecords().stream()
                .map(StudentIntakeResponse::fromProjection)
                .filter(record -> facultyFilter == null
                        || (record.faculty() != null && record.faculty().trim().equalsIgnoreCase(facultyFilter)))
                .filter(record -> readinessFilter == null
                        || readinessFilter.equals(record.intakeReadiness()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<StudentIntakeResponse> getStudentIntakeRecord(Long id) {
        return studentRepository.findIntakeRecordById(id)
                .map(StudentIntakeResponse::fromProjection);
    }

    @Transactional
    public StudentIntakeResponse createStudent(UpdateStudentRequest request) {
        return createStudent(request, null, null);
    }

    @Transactional
    public StudentIntakeResponse createStudent(
            UpdateStudentRequest request,
            String photoFilename,
            byte[] photoBytes) {
        if (request == null) {
            throw new IllegalArgumentException("Student details are required.");
        }

        String studentName = trimToNull(request.studentName());
        String matricNumber = trimToNull(request.matricNumber());
        if (studentName == null || matricNumber == null) {
            throw new IllegalArgumentException("Student name and matric number are required.");
        }

        String intakeReadiness = trimToNull(request.intakeReadiness());
        if (intakeReadiness != null && !Student.isValidIntakeReadiness(intakeReadiness)) {
            throw new IllegalArgumentException(
                    "Invalid intakeReadiness value. Allowed values: Ready, In Progress, Needs Review, Not Started."
            );
        }

        boolean hasPhoto = photoBytes != null && photoBytes.length > 0;
        if (hasPhoto && !isAllowedPhotoFilename(photoFilename)) {
            throw new IllegalArgumentException("Reference photo must be a JPG or PNG image.");
        }

        if (studentRepository.findByStudentId(matricNumber) != null) {
            throw new IllegalArgumentException("Matric number '" + matricNumber + "' is already in use.");
        }
        if (userRepository.existsByUsername(matricNumber)) {
            throw new IllegalArgumentException("Username '" + matricNumber + "' is already in use.");
        }

        Student student = new Student();
        student.setUsername(matricNumber);
        student.setPassword(passwordEncoder.encode(DEFAULT_STUDENT_PASSWORD));
        student.setStudentId(matricNumber);
        student.setLegalName(studentName);
        student.setDegree(trimToNull(request.programme()));
        student.setFaculty(trimToNull(request.faculty()));
        if (request.phoneticSpelling() != null) {
            student.setPhoneticSpelling(trimToNull(request.phoneticSpelling()));
        }
        if (request.phoneticOptions() != null) {
            student.setPhoneticOptions(StudentIntakeResponse.serializePhoneticOptions(request.phoneticOptions()));
        }

        if (hasPhoto) {
            String refPhotoPath = photoStorageService.saveStudentPhoto(matricNumber, photoFilename, photoBytes);
            student.setRefPhotoPath(refPhotoPath);
            student.setLastUpload(LocalDateTime.now());
        }

        student.setIntakeReadiness(
                intakeReadiness != null
                        ? intakeReadiness
                        : Student.deriveIntakeReadiness(student.hasReferencePhotos(), student.hasPronunciation())
        );

        Student saved = studentRepository.save(student);
        return StudentIntakeResponse.fromEntity(saved);
    }

    private static boolean isAllowedPhotoFilename(String filename) {
        if (filename == null || filename.isBlank()) {
            return false;
        }
        int dotIndex = filename.lastIndexOf('.');
        if (dotIndex < 0) {
            return false;
        }
        String ext = filename.substring(dotIndex).trim().toLowerCase(Locale.ROOT);
        return ALLOWED_PHOTO_EXTENSIONS.contains(ext);
    }

    @Transactional
    public StudentIntakeResponse updateIntakeReadiness(Long id, String intakeReadiness) {
        String normalized = trimToNull(intakeReadiness);
        if (!Student.isValidIntakeReadiness(normalized)) {
            throw new IllegalArgumentException(
                    "Invalid intakeReadiness value. Allowed values: Ready, In Progress, Needs Review, Not Started."
            );
        }

        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new StudentNotFoundException("Student not found."));

        student.setIntakeReadiness(normalized);
        Student saved = studentRepository.save(student);
        return StudentIntakeResponse.fromEntity(saved);
    }

    @Transactional
    public StudentIntakeResponse updateStudent(Long id, UpdateStudentRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Update request body is required.");
        }

        String studentName = trimToNull(request.studentName());
        String matricNumber = trimToNull(request.matricNumber());
        if (studentName == null || matricNumber == null) {
            throw new IllegalArgumentException("Student name and matric number are required.");
        }

        String intakeReadiness = trimToNull(request.intakeReadiness());
        if (intakeReadiness != null && !Student.isValidIntakeReadiness(intakeReadiness)) {
            throw new IllegalArgumentException(
                    "Invalid intakeReadiness value. Allowed values: Ready, In Progress, Needs Review, Not Started."
            );
        }

        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new StudentNotFoundException("Student not found."));

        if (!matricNumber.equals(student.getStudentId())) {
            Student conflict = studentRepository.findByStudentId(matricNumber);
            if (conflict != null && !conflict.getId().equals(student.getId())) {
                throw new IllegalArgumentException("Matric number '" + matricNumber + "' is already in use.");
            }
        }

        student.setLegalName(studentName);
        student.setStudentId(matricNumber);
        student.setDegree(trimToNull(request.programme()));
        student.setFaculty(trimToNull(request.faculty()));
        if (request.phoneticSpelling() != null) {
            student.setPhoneticSpelling(trimToNull(request.phoneticSpelling()));
        }
        if (request.phoneticOptions() != null) {
            student.setPhoneticOptions(StudentIntakeResponse.serializePhoneticOptions(request.phoneticOptions()));
        }
        if (intakeReadiness != null) {
            student.setIntakeReadiness(intakeReadiness);
        } else if (!Student.READINESS_READY.equals(student.getIntakeReadiness())) {
            student.setIntakeReadiness(
                    Student.deriveIntakeReadiness(student.hasReferencePhotos(), student.hasPronunciation())
            );
        }

        Student saved = studentRepository.save(student);
        return StudentIntakeResponse.fromEntity(saved);
    }

    @Transactional
    public void deleteStudent(Long id) {
        if (!studentRepository.existsById(id)) {
            throw new StudentNotFoundException("Student not found.");
        }
        studentRepository.deleteById(id);
    }

    @Transactional
    public StudentIntakeResponse updatePhoneticSpelling(Long id, String phoneticSpelling) {
        return updatePhoneticSpelling(id, phoneticSpelling, null);
    }

    @Transactional
    public StudentIntakeResponse updatePhoneticSpelling(
            Long id,
            String phoneticSpelling,
            List<String> phoneticOptions) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new StudentNotFoundException("Student not found."));

        student.setPhoneticSpelling(trimToNull(phoneticSpelling));
        if (phoneticOptions != null) {
            student.setPhoneticOptions(StudentIntakeResponse.serializePhoneticOptions(phoneticOptions));
        }
        if (!Student.READINESS_READY.equals(student.getIntakeReadiness())) {
            student.setIntakeReadiness(
                    Student.deriveIntakeReadiness(student.hasReferencePhotos(), student.hasPronunciation())
            );
        }

        Student saved = studentRepository.save(student);
        return StudentIntakeResponse.fromEntity(saved);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static class StudentNotFoundException extends RuntimeException {
        public StudentNotFoundException(String message) {
            super(message);
        }
    }
}
