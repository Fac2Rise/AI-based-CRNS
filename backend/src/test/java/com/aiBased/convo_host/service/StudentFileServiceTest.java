package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.StudentFileResponse;
import com.aiBased.convo_host.dto.StudentImportRecord;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.model.StudentFile;
import com.aiBased.convo_host.repository.StudentFileRepository;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StudentFileServiceTest {

    @Mock
    private StudentFileRepository studentFileRepository;

    @Mock
    private StudentImportService studentImportService;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @TempDir
    Path tempStorageDir;

    private StudentFileService studentFileService;
    private StudentImportService realImportService;

    @BeforeEach
    void setUp() {
        PhotoStorageService photoStorageService = new PhotoStorageService(tempStorageDir);
        studentFileService = new StudentFileService(studentFileRepository, studentImportService);
        realImportService = new StudentImportService(
                studentRepository,
                userRepository,
                passwordEncoder,
                photoStorageService
        );
    }

    private void stubRepositorySaveAssigningId() {
        AtomicLong seq = new AtomicLong(1L);
        when(studentFileRepository.save(any(StudentFile.class))).thenAnswer(invocation -> {
            StudentFile entity = invocation.getArgument(0);
            if (entity.getId() == null) {
                entity.setId(seq.getAndIncrement());
            }
            return entity;
        });
    }

    private static byte[] createZip(Map<String, byte[]> entries) throws IOException {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
             ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {
            for (Map.Entry<String, byte[]> item : entries.entrySet()) {
                zos.putNextEntry(new ZipEntry(item.getKey()));
                if (!item.getKey().endsWith("/")) {
                    zos.write(item.getValue());
                }
                zos.closeEntry();
            }
            zos.finish();
            return baos.toByteArray();
        }
    }

    @Test
    void processUpload_validZipWithCsvAndPhotosFolder_completesSuccessfully() throws Exception {
        stubRepositorySaveAssigningId();
        when(studentImportService.importStudents(anyList())).thenReturn(2);

        String csv = "\uFEFFstudentId,legalName,degree,username,password,faculty,refPhotoPath\r\n"
                + "S70001,\"Aisyah, Binti Ahmad\",Bachelor of Computer Science,S70001,pass123,Fakulti Sains Komputer dan Mathematics,photos/S70001.jpg\r\n"
                + "S70002,Muhammad Daniel,\"Bachelor of Science, Marine\",S70002,pass456,Fakulti Sains and Sekitaran Marine,\r\n";

        byte[] photo1 = new byte[]{(byte) 0xFF, (byte) 0xD8, 0x01, 0x02};

        Map<String, byte[]> entries = new LinkedHashMap<>();
        entries.put("students.csv", csv.getBytes(StandardCharsets.UTF_8));
        entries.put("photos/S70001.jpg", photo1);
        entries.put("__MACOSX/._students.csv", new byte[]{0x00, 0x05});
        entries.put(".DS_Store", new byte[]{0x01, 0x02});

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "../folder/graduating_students_2026.zip",
                "application/zip",
                createZip(entries)
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_COMPLETED, response.status());
        assertEquals("graduating_students_2026.zip", response.fileName());
        assertEquals("application/zip", response.contentType());
        assertEquals(2, response.recordsProcessed());
        assertNull(response.errorMessage());
        verify(studentFileRepository, times(1)).save(any(StudentFile.class));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<StudentImportRecord>> recordsCaptor = ArgumentCaptor.forClass(List.class);
        verify(studentImportService).importStudents(recordsCaptor.capture());

        List<StudentImportRecord> parsed = recordsCaptor.getValue();
        assertEquals(2, parsed.size());
        assertEquals("S70001", parsed.get(0).studentId());
        assertEquals("Aisyah, Binti Ahmad", parsed.get(0).legalName());
        assertEquals("Fakulti Sains Komputer dan Mathematics", parsed.get(0).faculty());
        assertEquals("photos/S70001.jpg", parsed.get(0).refPhotoPath());
        assertArrayEquals(photo1, parsed.get(0).refPhoto());

        assertEquals("S70002", parsed.get(1).studentId());
        assertEquals("Bachelor of Science, Marine", parsed.get(1).degree());
        assertEquals("Fakulti Sains and Sekitaran Marine", parsed.get(1).faculty());
        assertNull(parsed.get(1).refPhoto());
    }

    @Test
    void sampleZip_containsCsvAndPhotosFolderAndParsesCleanly() {
        byte[] sampleZip = studentFileService.getSampleZipBytes();
        List<StudentImportRecord> records = studentFileService.parseZipArchive(sampleZip);

        assertEquals(2, records.size());
        assertEquals("S70001", records.get(0).studentId());
        assertEquals("Aisyah Binti Ahmad", records.get(0).legalName());
        assertEquals("Bachelor of Computer Science", records.get(0).degree());
        assertEquals("S70001", records.get(0).username());
        assertEquals("password123", records.get(0).password());
        assertEquals("Fakulti Sains Komputer dan Mathematics", records.get(0).faculty());
        assertEquals("photos/S70001.jpg", records.get(0).refPhotoPath());
        assertNotNull(records.get(0).refPhoto());
        assertTrue(records.get(0).refPhoto().length > 0);

        assertEquals("S70002", records.get(1).studentId());
        assertEquals("photos/S70002.jpg", records.get(1).refPhotoPath());
        assertNotNull(records.get(1).refPhoto());
    }

    @Test
    void processUpload_zipWithNestedParentFolder_resolvesPhotosFolder() throws Exception {
        stubRepositorySaveAssigningId();
        when(studentImportService.importStudents(anyList())).thenReturn(1);

        String csv = "studentId,legalName,refPhotoPath\nS70003,Nurul Huda,photos/S70003.png\n";
        byte[] photo = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47};

        Map<String, byte[]> entries = new LinkedHashMap<>();
        entries.put("convocation_2026/students.csv", csv.getBytes(StandardCharsets.UTF_8));
        entries.put("convocation_2026/photos/S70003.png", photo);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "convocation_2026.zip",
                "application/x-zip-compressed",
                createZip(entries)
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_COMPLETED, response.status());
        assertEquals(1, response.recordsProcessed());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<StudentImportRecord>> recordsCaptor = ArgumentCaptor.forClass(List.class);
        verify(studentImportService).importStudents(recordsCaptor.capture());
        assertArrayEquals(photo, recordsCaptor.getValue().get(0).refPhoto());
    }

    @Test
    void processUpload_invalidZipBytes_marksRecordFailed() {
        stubRepositorySaveAssigningId();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "corrupted.zip",
                "application/zip",
                "not actually a zip archive".getBytes(StandardCharsets.UTF_8)
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_FAILED, response.status());
        assertEquals(0, response.recordsProcessed());
        assertNotNull(response.errorMessage());
        assertTrue(response.errorMessage().contains("ZIP"));
        verifyNoInteractions(studentImportService);
    }

    @Test
    void processUpload_zipWithoutCsv_marksRecordFailed() throws Exception {
        stubRepositorySaveAssigningId();

        Map<String, byte[]> entries = Map.of("photos/S70001.jpg", new byte[]{1, 2, 3});
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "photos_only.zip",
                "application/zip",
                createZip(entries)
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_FAILED, response.status());
        assertEquals(0, response.recordsProcessed());
        assertNotNull(response.errorMessage());
        assertTrue(response.errorMessage().contains("CSV"));
        verifyNoInteractions(studentImportService);
    }

    @Test
    void processUpload_zipWithPathTraversal_marksRecordFailed() throws Exception {
        stubRepositorySaveAssigningId();

        Map<String, byte[]> entries = Map.of("../evil.csv", "studentId,legalName\nS1,Evil\n".getBytes(StandardCharsets.UTF_8));
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "traversal.zip",
                "application/zip",
                createZip(entries)
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_FAILED, response.status());
        assertNotNull(response.errorMessage());
        assertTrue(response.errorMessage().contains("Invalid ZIP entry path"));
        verifyNoInteractions(studentImportService);
    }

    @Test
    void processUpload_zipWithInvalidUtf8Csv_marksRecordFailed() throws Exception {
        stubRepositorySaveAssigningId();

        byte[] invalidUtf8 = new byte[]{(byte) 0xFF, (byte) 0xFE, 0x41, 0x42};
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "bad_encoding.zip",
                "application/zip",
                createZip(Map.of("students.csv", invalidUtf8))
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_FAILED, response.status());
        assertEquals(0, response.recordsProcessed());
        assertNotNull(response.errorMessage());
        assertTrue(response.errorMessage().contains("UTF-8"));
        verifyNoInteractions(studentImportService);
    }

    @Test
    void processUpload_refPhotoPathOutsidePhotosFolder_marksRecordFailed() throws Exception {
        stubRepositorySaveAssigningId();

        String csv = "studentId,legalName,refPhotoPath\nS70001,Aisyah,S70001.jpg\n";
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "bad_photo_path.zip",
                "application/zip",
                createZip(Map.of("students.csv", csv.getBytes(StandardCharsets.UTF_8)))
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_FAILED, response.status());
        assertNotNull(response.errorMessage());
        assertTrue(response.errorMessage().contains("photos/"));
        verifyNoInteractions(studentImportService);
    }

    @Test
    void processUpload_zipWithMissingReferencedPhoto_marksRecordFailed() throws Exception {
        stubRepositorySaveAssigningId();

        String csv = "studentId,legalName,refPhotoPath\nS70001,Aisyah,photos/S70001.jpg\n";
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "missing_photo.zip",
                "application/zip",
                createZip(Map.of("students.csv", csv.getBytes(StandardCharsets.UTF_8)))
        );

        StudentFileResponse response = studentFileService.processUpload(file);

        assertEquals(StudentFile.STATUS_FAILED, response.status());
        assertNotNull(response.errorMessage());
        assertTrue(response.errorMessage().contains("not found in ZIP archive"));
        verifyNoInteractions(studentImportService);
    }

    @Test
    void processUpload_unsupportedExtension_throwsValidationException() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "students.csv",
                "text/csv",
                "studentId,legalName\nS1,Alice\n".getBytes(StandardCharsets.UTF_8)
        );

        assertThrows(StudentFileService.FileValidationException.class,
                () -> studentFileService.processUpload(file));
        verifyNoInteractions(studentFileRepository);
    }

    @Test
    void processUpload_mismatchedContentType_throwsValidationException() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "fake.zip",
                "image/png",
                "not a zip".getBytes(StandardCharsets.UTF_8)
        );

        assertThrows(StudentFileService.FileValidationException.class,
                () -> studentFileService.processUpload(file));
        verifyNoInteractions(studentFileRepository);
    }

    @Test
    void processUpload_emptyFile_throwsValidationException() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "empty.zip",
                "application/zip",
                new byte[0]
        );

        assertThrows(StudentFileService.FileValidationException.class,
                () -> studentFileService.processUpload(file));
        verifyNoInteractions(studentFileRepository);
    }

    @Test
    void importStudents_createsNewAndUpdatesExistingStudentsIncludingFacultyAndStoredPhotoPaths() throws Exception {
        Student existing = new Student();
        existing.setStudentId("S1001");
        existing.setLegalName("Old Name");
        existing.setFaculty("Old Faculty");
        existing.setPhoneticSpelling("old-name");

        byte[] photoExisting = new byte[]{1, 2, 3};
        byte[] photoNew = new byte[]{4, 5, 6};

        when(studentRepository.findAllByStudentIdIn(List.of("S1001", "S1002"))).thenReturn(List.of(existing));
        when(userRepository.existsByUsername("S1002")).thenReturn(false);
        when(passwordEncoder.encode("S1002")).thenReturn("hashed-S1002");

        int count = realImportService.importStudents(List.of(
                new StudentImportRecord("S1001", null, "BSc Updated", null, null, "  New Faculty  ", "photos/S1001.jpg", photoExisting),
                new StudentImportRecord("S1002", "Jane Doe", "BSc CS", null, null, "  Fakulti Sains Komputer  ", "photos/S1002.jpg", photoNew)
        ));

        assertEquals(2, count);
        assertEquals("Old Name", existing.getLegalName());
        assertEquals("BSc Updated", existing.getDegree());
        assertEquals("New Faculty", existing.getFaculty());
        assertEquals("photos/S1001.jpg", existing.getRefPhotoPath());
        assertNotNull(existing.getLastUpload());
        assertEquals(Student.READINESS_NEEDS_REVIEW, existing.getIntakeReadiness());
        assertArrayEquals(photoExisting, Files.readAllBytes(tempStorageDir.resolve("photos/S1001.jpg")));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Student>> savedCaptor = ArgumentCaptor.forClass(List.class);
        verify(studentRepository).saveAll(savedCaptor.capture());
        verify(studentRepository).flush();

        Student created = savedCaptor.getValue().get(1);
        assertEquals("S1002", created.getStudentId());
        assertEquals("S1002", created.getUsername());
        assertEquals("hashed-S1002", created.getPassword());
        assertEquals("Jane Doe", created.getLegalName());
        assertEquals("Fakulti Sains Komputer", created.getFaculty());
        assertEquals("photos/S1002.jpg", created.getRefPhotoPath());
        assertNotNull(created.getLastUpload());
        assertEquals(Student.READINESS_IN_PROGRESS, created.getIntakeReadiness());
        assertArrayEquals(photoNew, Files.readAllBytes(tempStorageDir.resolve("photos/S1002.jpg")));
    }

    @Test
    void importStudents_duplicateStudentIdInFile_throwsExceptionBeforeDbOrHashing() {
        List<StudentImportRecord> records = List.of(
                new StudentImportRecord("S1001", "Alice", null, null, null, "FSKM"),
                new StudentImportRecord("S1001", "Alice Again", null, null, null, "FSKM")
        );

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> realImportService.importStudents(records));
        assertTrue(ex.getMessage().contains("duplicate studentId"));
        verifyNoInteractions(studentRepository, userRepository, passwordEncoder);
    }

    @Test
    void importStudents_duplicateUsernameInFile_throwsException() {
        List<StudentImportRecord> records = List.of(
                new StudentImportRecord("S1001", "Alice", null, "sharedUser", null, "FSKM"),
                new StudentImportRecord("S1002", "Bob", null, "sharedUser", null, "FSKM")
        );
        when(studentRepository.findAllByStudentIdIn(List.of("S1001", "S1002"))).thenReturn(List.of());
        when(userRepository.existsByUsername("sharedUser")).thenReturn(false);
        when(passwordEncoder.encode("S1001")).thenReturn("encoded");

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> realImportService.importStudents(records));
        assertTrue(ex.getMessage().contains("already in use"));
        verify(studentRepository, never()).saveAll(any());
    }
}
