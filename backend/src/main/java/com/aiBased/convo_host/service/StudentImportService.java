package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.StudentImportRecord;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class StudentImportService {

    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final PhotoStorageService photoStorageService;

    public StudentImportService(
            StudentRepository studentRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            PhotoStorageService photoStorageService) {
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.photoStorageService = photoStorageService;
    }

    @Transactional
    public int importStudents(List<StudentImportRecord> records) {
        if (records == null || records.isEmpty()) {
            throw new IllegalArgumentException("No student records found in the uploaded file.");
        }

        List<String> studentIds = extractAndValidateStudentIds(records);
        Map<String, Student> existingByStudentId = studentRepository.findAllByStudentIdIn(studentIds)
                .stream()
                .collect(Collectors.toMap(Student::getStudentId, Function.identity()));

        Set<String> seenNewUsernames = new HashSet<>();
        List<Student> studentsToSave = new ArrayList<>(records.size());
        List<PendingPhoto> pendingPhotos = new ArrayList<>();

        for (int i = 0; i < records.size(); i++) {
            StudentImportRecord record = records.get(i);
            String studentId = studentIds.get(i);
            Student existing = existingByStudentId.get(studentId);

            Student target;
            if (existing != null) {
                updateExistingStudent(existing, record);
                target = existing;
            } else {
                target = createNewStudent(record, studentId, i + 1, seenNewUsernames);
            }
            studentsToSave.add(target);

            if (record.refPhoto() != null && record.refPhoto().length > 0 && trimToNull(record.refPhotoPath()) != null) {
                pendingPhotos.add(new PendingPhoto(target, record.refPhotoPath().trim(), record.refPhoto()));
            }
        }

        LocalDateTime now = LocalDateTime.now();
        for (PendingPhoto pending : pendingPhotos) {
            String storedPath = photoStorageService.savePhotoAtRelativePath(pending.refPhotoPath(), pending.photoBytes());
            Student student = pending.student();
            student.setRefPhotoPath(storedPath);
            student.setLastUpload(now);
            student.setIntakeReadiness(
                    Student.deriveIntakeReadiness(student.hasReferencePhotos(), student.hasPronunciation())
            );
        }

        studentRepository.saveAll(studentsToSave);
        studentRepository.flush();
        return studentsToSave.size();
    }

    private List<String> extractAndValidateStudentIds(List<StudentImportRecord> records) {
        List<String> studentIds = new ArrayList<>(records.size());
        Set<String> seenStudentIds = new HashSet<>(records.size());

        for (int i = 0; i < records.size(); i++) {
            int rowNumber = i + 1;
            String studentId = trimToNull(records.get(i).studentId());
            if (studentId == null) {
                throw new IllegalArgumentException("Record " + rowNumber + ": missing required 'studentId'.");
            }
            if (!seenStudentIds.add(studentId)) {
                throw new IllegalArgumentException("Record " + rowNumber + ": duplicate studentId '" + studentId + "' in file.");
            }
            studentIds.add(studentId);
        }
        return studentIds;
    }

    private void updateExistingStudent(Student student, StudentImportRecord record) {
        applyIfPresent(record.legalName(), student::setLegalName);
        applyIfPresent(record.degree(), student::setDegree);
        applyIfPresent(record.faculty(), student::setFaculty);
        applyIfPresent(record.password(), raw -> student.setPassword(passwordEncoder.encode(raw)));
    }

    private Student createNewStudent(
            StudentImportRecord record,
            String studentId,
            int rowNumber,
            Set<String> seenNewUsernames) {
        String legalName = trimToNull(record.legalName());
        if (legalName == null) {
            throw new IllegalArgumentException(
                    "Record " + rowNumber + " (studentId=" + studentId + "): missing required 'legalName' for new student.");
        }

        String username = Optional.ofNullable(trimToNull(record.username())).orElse(studentId);
        if (!seenNewUsernames.add(username) || userRepository.existsByUsername(username)) {
            throw new IllegalArgumentException(
                    "Record " + rowNumber + ": username '" + username + "' is already in use.");
        }

        String rawPassword = Optional.ofNullable(trimToNull(record.password())).orElse(studentId);

        Student student = new Student();
        student.setUsername(username);
        student.setPassword(passwordEncoder.encode(rawPassword));
        student.setStudentId(studentId);
        student.setLegalName(legalName);
        student.setDegree(trimToNull(record.degree()));
        student.setFaculty(trimToNull(record.faculty()));
        return student;
    }

    private static void applyIfPresent(String rawValue, Consumer<String> setter) {
        String trimmed = trimToNull(rawValue);
        if (trimmed != null) {
            setter.accept(trimmed);
        }
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private record PendingPhoto(Student student, String refPhotoPath, byte[] photoBytes) {
    }
}
