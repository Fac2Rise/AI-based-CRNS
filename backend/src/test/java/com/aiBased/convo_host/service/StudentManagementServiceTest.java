package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.StudentIntakeProjection;
import com.aiBased.convo_host.dto.StudentIntakeResponse;
import com.aiBased.convo_host.dto.UpdateStudentRequest;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StudentManagementServiceTest {

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private PhotoStorageService photoStorageService;

    private StudentManagementService service;

    @BeforeEach
    void setUp() {
        service = new StudentManagementService(studentRepository, userRepository, passwordEncoder, photoStorageService);
    }

    private static StudentIntakeProjection projection(
            Long id,
            String matricNumber,
            String studentName,
            String programme,
            String faculty,
            String intakeReadiness,
            Object lastUpload,
            Boolean hasReferencePhotos,
            Boolean hasPronunciation
    ) {
        return new StudentIntakeProjection() {
            @Override public Long getId() { return id; }
            @Override public String getMatricNumber() { return matricNumber; }
            @Override public String getStudentName() { return studentName; }
            @Override public String getProgramme() { return programme; }
            @Override public String getFaculty() { return faculty; }
            @Override public String getIntakeReadiness() { return intakeReadiness; }
            @Override public Object getLastUpload() { return lastUpload; }
            @Override public Boolean getHasReferencePhotos() { return hasReferencePhotos; }
            @Override public Boolean getHasPronunciation() { return hasPronunciation; }
            @Override public String getPhoneticSpelling() { return Boolean.TRUE.equals(hasPronunciation) ? "noo-ROOL AY-nah" : null; }
            @Override public String getPhoneticOptions() { return null; }
        };
    }

    @Test
    void getStudentIntakeRecords_filtersByFacultyAndReadiness() {
        StudentIntakeProjection r1 = projection(
                1L, "S76104", "Nurul Aina", "BCS (SE)",
                "Faculty of Computer Science and Mathematics (FSKM)",
                Student.READINESS_READY, Timestamp.valueOf(LocalDateTime.of(2026, 12, 7, 14, 15)),
                true, true
        );
        StudentIntakeProjection r2 = projection(
                2L, "S76219", "Ahmad Danish", "BSc (Marine Biology)",
                "Faculty of Science and Marine Environment (FSSM)",
                null, null,
                false, false
        );
        when(studentRepository.findAllIntakeRecords()).thenReturn(List.of(r1, r2));

        List<StudentIntakeResponse> fskmReady = service.getStudentIntakeRecords(
                "Faculty of Computer Science and Mathematics (FSKM)",
                "Ready"
        );
        assertEquals(1, fskmReady.size());
        assertEquals("S76104", fskmReady.get(0).matricNumber());
        assertEquals(LocalDateTime.of(2026, 12, 7, 14, 15), fskmReady.get(0).lastUpload());

        List<StudentIntakeResponse> notStarted = service.getStudentIntakeRecords(null, "Not Started");
        assertEquals(1, notStarted.size());
        assertEquals("S76219", notStarted.get(0).matricNumber());
        assertEquals(Student.READINESS_NOT_STARTED, notStarted.get(0).intakeReadiness());
    }

    @Test
    void getStudentIntakeRecords_invalidReadinessFilter_throws() {
        assertThrows(IllegalArgumentException.class,
                () -> service.getStudentIntakeRecords(null, "Approved"));
    }

    @Test
    void updateIntakeReadiness_validStatus_persistsAndReturnsDto() {
        Student student = new Student();
        student.setId(1L);
        student.setStudentId("S76104");
        student.setLegalName("Nurul Aina");
        student.setDegree("BCS (SE)");
        student.setFaculty("Faculty of Computer Science and Mathematics (FSKM)");
        student.setRefPhotoPath("photos/S76104.jpg");
        student.setPhoneticSpelling("noo-rool eye-nah");
        student.setIntakeReadiness(Student.READINESS_NEEDS_REVIEW);
        student.setLastUpload(LocalDateTime.of(2026, 12, 7, 14, 15));

        when(studentRepository.findById(1L)).thenReturn(Optional.of(student));
        when(studentRepository.save(any(Student.class))).thenAnswer(inv -> inv.getArgument(0));

        StudentIntakeResponse updated = service.updateIntakeReadiness(1L, Student.READINESS_READY);

        assertEquals(Student.READINESS_READY, updated.intakeReadiness());
        assertTrue(updated.hasReferencePhotos());
        assertTrue(updated.hasPronunciation());
        verify(studentRepository).save(student);
    }

    @Test
    void updateIntakeReadiness_missingStudent_throwsNotFound() {
        when(studentRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(StudentManagementService.StudentNotFoundException.class,
                () -> service.updateIntakeReadiness(99L, Student.READINESS_READY));
    }

    @Test
    void updateIntakeReadiness_invalidStatus_throwsBadRequest() {
        assertThrows(IllegalArgumentException.class,
                () -> service.updateIntakeReadiness(1L, "Unknown"));
        verifyNoInteractions(studentRepository);
    }

    @Test
    void createStudent_validRequest_savesWithDefaultPasswordAndReturnsDto() {
        when(studentRepository.findByStudentId("S76500")).thenReturn(null);
        when(userRepository.existsByUsername("S76500")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("$2a$10$encoded");
        when(studentRepository.save(any(Student.class))).thenAnswer(inv -> {
            Student saved = inv.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        UpdateStudentRequest request = new UpdateStudentRequest(
                "  Aisyah Humaira  ",
                "  S76500  ",
                "  Bachelor of Computer Science  ",
                "  Faculty of Computer Science and Mathematics (FSKM)  ",
                null
        );

        StudentIntakeResponse created = service.createStudent(request);

        assertEquals(10L, created.id());
        assertEquals("S76500", created.matricNumber());
        assertEquals("Aisyah Humaira", created.studentName());
        assertEquals("Bachelor of Computer Science", created.programme());
        assertEquals("Faculty of Computer Science and Mathematics (FSKM)", created.faculty());
        assertEquals(Student.READINESS_NOT_STARTED, created.intakeReadiness());
        verify(passwordEncoder).encode("password123");
        verify(studentRepository).save(any(Student.class));
    }

    @Test
    void createStudent_withJpgPhoto_savesPhotoAndMarksHasReferencePhotos() {
        when(studentRepository.findByStudentId("S76501")).thenReturn(null);
        when(userRepository.existsByUsername("S76501")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("$2a$10$encoded");
        when(photoStorageService.saveStudentPhoto(eq("S76501"), eq("portrait.png"), any(byte[].class)))
                .thenReturn("photos/S76501.png");
        when(studentRepository.save(any(Student.class))).thenAnswer(inv -> {
            Student saved = inv.getArgument(0);
            saved.setId(11L);
            return saved;
        });

        UpdateStudentRequest request = new UpdateStudentRequest(
                "Farah Nabilah", "S76501", "BCS", "FSKM", null
        );

        StudentIntakeResponse created = service.createStudent(request, "portrait.png", new byte[]{1, 2, 3});

        assertEquals(11L, created.id());
        assertTrue(created.hasReferencePhotos());
        assertNotNull(created.lastUpload());
        assertEquals(Student.READINESS_IN_PROGRESS, created.intakeReadiness());
        verify(photoStorageService).saveStudentPhoto(eq("S76501"), eq("portrait.png"), any(byte[].class));
    }

    @Test
    void createStudent_withUnsupportedPhotoExtension_throwsBadRequest() {
        UpdateStudentRequest request = new UpdateStudentRequest(
                "Farah Nabilah", "S76501", "BCS", "FSKM", null
        );

        assertThrows(IllegalArgumentException.class,
                () -> service.createStudent(request, "portrait.webp", new byte[]{1, 2, 3}));
        verifyNoInteractions(photoStorageService);
        verify(studentRepository, never()).save(any());
    }

    @Test
    void createStudent_duplicateMatricNumber_throwsBadRequest() {
        Student existing = new Student();
        existing.setId(2L);
        existing.setStudentId("S76500");
        when(studentRepository.findByStudentId("S76500")).thenReturn(existing);

        UpdateStudentRequest request = new UpdateStudentRequest(
                "Aisyah", "S76500", "BCS", "FSKM", Student.READINESS_NOT_STARTED
        );

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.createStudent(request));
        assertTrue(ex.getMessage().contains("already in use"));
        verify(studentRepository, never()).save(any());
    }

    @Test
    void updateStudent_validRequest_updatesFieldsAndReturnsDto() {
        Student student = new Student();
        student.setId(1L);
        student.setStudentId("S76104");
        student.setLegalName("Old Name");
        student.setDegree("Old Programme");
        student.setFaculty("Old Faculty");
        student.setRefPhotoPath("photos/S76104.jpg");
        student.setPhoneticSpelling("noo-rool");
        student.setIntakeReadiness(Student.READINESS_NEEDS_REVIEW);

        when(studentRepository.findById(1L)).thenReturn(Optional.of(student));
        when(studentRepository.findByStudentId("S76999")).thenReturn(null);
        when(studentRepository.save(any(Student.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateStudentRequest request = new UpdateStudentRequest(
                "  Nurul Aina Updated  ",
                "  S76999  ",
                "  Bachelor of Computer Science  ",
                "  Faculty of Computer Science and Mathematics (FSKM)  ",
                Student.READINESS_READY
        );

        StudentIntakeResponse updated = service.updateStudent(1L, request);

        assertEquals("Nurul Aina Updated", updated.studentName());
        assertEquals("S76999", updated.matricNumber());
        assertEquals("Bachelor of Computer Science", updated.programme());
        assertEquals("Faculty of Computer Science and Mathematics (FSKM)", updated.faculty());
        assertEquals(Student.READINESS_READY, updated.intakeReadiness());
        assertTrue(updated.hasReferencePhotos());
        assertTrue(updated.hasPronunciation());
        verify(studentRepository).save(student);
    }

    @Test
    void updateStudent_duplicateMatricNumber_throwsBadRequest() {
        Student student = new Student();
        student.setId(1L);
        student.setStudentId("S76104");

        Student other = new Student();
        other.setId(2L);
        other.setStudentId("S76200");

        when(studentRepository.findById(1L)).thenReturn(Optional.of(student));
        when(studentRepository.findByStudentId("S76200")).thenReturn(other);

        UpdateStudentRequest request = new UpdateStudentRequest(
                "Nurul Aina", "S76200", "BCS", "FSKM", Student.READINESS_READY
        );

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.updateStudent(1L, request));
        assertTrue(ex.getMessage().contains("already in use"));
        verify(studentRepository, never()).save(any());
    }

    @Test
    void updateStudent_missingRequiredFields_throwsBadRequest() {
        UpdateStudentRequest request = new UpdateStudentRequest("  ", "S76104", "BCS", "FSKM", "Ready");

        assertThrows(IllegalArgumentException.class, () -> service.updateStudent(1L, request));
        verifyNoInteractions(studentRepository);
    }

    @Test
    void updateStudent_missingStudent_throwsNotFound() {
        when(studentRepository.findById(99L)).thenReturn(Optional.empty());

        UpdateStudentRequest request = new UpdateStudentRequest(
                "Nurul Aina", "S76104", "BCS", "FSKM", Student.READINESS_READY
        );

        assertThrows(StudentManagementService.StudentNotFoundException.class,
                () -> service.updateStudent(99L, request));
    }

    @Test
    void deleteStudent_existingId_deletes() {
        when(studentRepository.existsById(5L)).thenReturn(true);

        service.deleteStudent(5L);

        verify(studentRepository).deleteById(5L);
    }

    @Test
    void deleteStudent_missingId_throwsNotFound() {
        when(studentRepository.existsById(5L)).thenReturn(false);

        assertThrows(StudentManagementService.StudentNotFoundException.class,
                () -> service.deleteStudent(5L));
        verify(studentRepository, never()).deleteById(any());
    }
}
