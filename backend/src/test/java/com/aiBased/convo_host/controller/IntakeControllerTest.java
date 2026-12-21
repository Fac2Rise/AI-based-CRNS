package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.EmbeddingService;
import com.aiBased.convo_host.service.PhotoStorageService;
import com.aiBased.convo_host.service.RedisPublisherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class IntakeControllerTest {

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private EmbeddingService embeddingService;

    @Mock
    private RedisPublisherService redisPublisherService;

    @Mock
    private PhotoStorageService photoStorageService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        IntakeController controller = new IntakeController(
                studentRepository,
                embeddingService,
                redisPublisherService,
                photoStorageService
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void handlePhotoUpload_photoOnly_setsLastUploadAndInProgress() throws Exception {
        Student student = new Student();
        student.setStudentId("S76104");
        student.setLegalName("Nurul Aina");

        float[] embedding = new float[]{0.1f, 0.2f};
        when(studentRepository.findByStudentId("S76104")).thenReturn(student);
        when(embeddingService.requestFaceEmbedding(any(), eq("photo.jpg"))).thenReturn(embedding);
        when(photoStorageService.saveStudentPhoto(eq("S76104"), eq("photo.jpg"), any()))
                .thenReturn("photos/S76104.jpg");

        MockMultipartFile photo = new MockMultipartFile("file", "photo.jpg", "image/jpeg", new byte[]{1, 2, 3});

        mockMvc.perform(multipart("/api/students/intake")
                        .file(photo)
                        .param("studentId", "S76104"))
                .andExpect(status().isOk());

        assertNotNull(student.getLastUpload());
        assertEquals("photos/S76104.jpg", student.getRefPhotoPath());
        assertEquals(Student.READINESS_IN_PROGRESS, student.getIntakeReadiness());
        assertTrue(student.hasReferencePhotos());
        assertFalse(student.hasPronunciation());
        verify(studentRepository).save(student);
        verify(redisPublisherService).publishStudentAdded("Nurul Aina", embedding);
    }

    @Test
    void handlePhotoUpload_photoAndPronunciation_setsNeedsReview() throws Exception {
        Student student = new Student();
        student.setStudentId("S76104");
        student.setLegalName("Nurul Aina");

        float[] embedding = new float[]{0.1f, 0.2f};
        when(studentRepository.findByStudentId("S76104")).thenReturn(student);
        when(embeddingService.requestFaceEmbedding(any(), eq("photo.jpg"))).thenReturn(embedding);
        when(photoStorageService.saveStudentPhoto(eq("S76104"), eq("photo.jpg"), any()))
                .thenReturn("photos/S76104.jpg");

        MockMultipartFile photo = new MockMultipartFile("file", "photo.jpg", "image/jpeg", new byte[]{1, 2, 3});

        mockMvc.perform(multipart("/api/students/intake")
                        .file(photo)
                        .param("studentId", "S76104")
                        .param("phoneticSpelling", "noo-rool eye-nah"))
                .andExpect(status().isOk());

        assertNotNull(student.getLastUpload());
        assertEquals("photos/S76104.jpg", student.getRefPhotoPath());
        assertEquals("noo-rool eye-nah", student.getPhoneticSpelling());
        assertEquals(Student.READINESS_NEEDS_REVIEW, student.getIntakeReadiness());
        assertTrue(student.hasReferencePhotos());
        assertTrue(student.hasPronunciation());
    }
}
