package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.StudentFileResponse;
import com.aiBased.convo_host.model.StudentFile;
import com.aiBased.convo_host.service.StudentFileService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class StudentFileControllerTest {

    @Mock
    private StudentFileService studentFileService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        StudentFileController controller = new StudentFileController(studentFileService);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void uploadStudentFile_completedZip_returns201() throws Exception {
        StudentFileResponse response = new StudentFileResponse(
                1L,
                "graduating_students_2026.zip",
                "1.2 KB",
                1228L,
                "application/zip",
                StudentFile.STATUS_COMPLETED,
                LocalDateTime.of(2026, 12, 5, 14, 45),
                2,
                null
        );
        when(studentFileService.processUpload(any())).thenReturn(response);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "graduating_students_2026.zip",
                "application/zip",
                new byte[]{0x50, 0x4B, 0x03, 0x04}
        );

        mockMvc.perform(multipart("/api/file/upload-file").file(file))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.fileName").value("graduating_students_2026.zip"))
                .andExpect(jsonPath("$.contentType").value("application/zip"))
                .andExpect(jsonPath("$.status").value("Completed"))
                .andExpect(jsonPath("$.recordsProcessed").value(2));
    }

    @Test
    void uploadStudentFile_failedProcessing_returns400WithFailedRecord() throws Exception {
        StudentFileResponse failedResponse = new StudentFileResponse(
                2L,
                "legacy_roster_import.zip",
                "64 B",
                64L,
                "application/zip",
                StudentFile.STATUS_FAILED,
                LocalDateTime.of(2026, 12, 5, 11, 5),
                0,
                "ZIP archive must contain a CSV student sheet."
        );
        when(studentFileService.processUpload(any())).thenReturn(failedResponse);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "legacy_roster_import.zip",
                "application/zip",
                new byte[]{0x50, 0x4B, 0x05, 0x06}
        );

        mockMvc.perform(multipart("/api/file/upload-file").file(file))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value("Failed"))
                .andExpect(jsonPath("$.errorMessage")
                        .value("ZIP archive must contain a CSV student sheet."));
    }

    @Test
    void uploadStudentFile_validationError_returns400() throws Exception {
        when(studentFileService.processUpload(any()))
                .thenThrow(new StudentFileService.FileValidationException("Unsupported file format. Only ZIP files are accepted."));

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "students.csv",
                "text/csv",
                new byte[]{1, 2, 3}
        );

        mockMvc.perform(multipart("/api/file/upload-file").file(file))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Unsupported file format. Only ZIP files are accepted."));
    }

    @Test
    void uploadStudentFile_exceeds50MB_returns413() throws Exception {
        when(studentFileService.processUpload(any()))
                .thenThrow(new StudentFileService.FileSizeLimitExceededException("File size exceeds the 50MB limit."));

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "huge.zip",
                "application/zip",
                new byte[]{0x50, 0x4B, 0x03, 0x04}
        );

        mockMvc.perform(multipart("/api/file/upload-file").file(file))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.message").value("File size exceeds the 50MB limit."));
    }

    @Test
    void getRecentUploads_returnsList() throws Exception {
        when(studentFileService.getRecentUploads()).thenReturn(List.of(
                new StudentFileResponse(
                        1L,
                        "student_package_2026.zip",
                        "1.8 KB",
                        1843L,
                        "application/zip",
                        StudentFile.STATUS_COMPLETED,
                        LocalDateTime.of(2026, 12, 5, 13, 18),
                        10,
                        null
                )
        ));

        mockMvc.perform(get("/api/file"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fileName").value("student_package_2026.zip"))
                .andExpect(jsonPath("$[0].status").value("Completed"));
    }

    @Test
    void downloadFile_existingFile_returnsAttachmentBytes() throws Exception {
        byte[] content = new byte[]{0x50, 0x4B, 0x03, 0x04, 0x14, 0x00};
        StudentFile entity = new StudentFile();
        entity.setId(5L);
        entity.setFileName("roster.zip");
        entity.setContentType("application/zip");
        entity.setFileData(content);

        when(studentFileService.getFileForDownload(5L)).thenReturn(Optional.of(entity));

        mockMvc.perform(get("/api/file/5/download"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("roster.zip")))
                .andExpect(content().contentType("application/zip"))
                .andExpect(content().bytes(content));
    }

    @Test
    void downloadFile_missingId_returns404() throws Exception {
        when(studentFileService.getFileForDownload(99L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/file/99/download"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Uploaded file not found."));
    }

    @Test
    void downloadSampleZip_returnsZipAttachment() throws Exception {
        byte[] sample = new byte[]{0x50, 0x4B, 0x03, 0x04, 0x14, 0x00};
        when(studentFileService.getSampleZipBytes()).thenReturn(sample);

        mockMvc.perform(get("/api/file/sample-zip"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("sample_students.zip")))
                .andExpect(content().contentType("application/zip"))
                .andExpect(content().bytes(sample));
    }
}
