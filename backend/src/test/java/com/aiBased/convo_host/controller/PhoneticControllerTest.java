package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.OllamaStatusResponse;
import com.aiBased.convo_host.dto.StudentIntakeResponse;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.OllamaPhoneticService;
import com.aiBased.convo_host.service.StudentManagementService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class PhoneticControllerTest {

    @Mock
    private OllamaPhoneticService ollamaPhoneticService;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private StudentManagementService studentManagementService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        PhoneticController controller = new PhoneticController(
                ollamaPhoneticService,
                studentRepository,
                studentManagementService
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void getStatus_returnsOllamaStatus() throws Exception {
        when(ollamaPhoneticService.getStatus()).thenReturn(
                new OllamaStatusResponse(true, "http://localhost:11434", "qwen2.5:7b", true, List.of("qwen2.5:7b"), "Ready")
        );

        mockMvc.perform(get("/api/phonetics/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reachable").value(true))
                .andExpect(jsonPath("$.modelAvailable").value(true))
                .andExpect(jsonPath("$.configuredModel").value("qwen2.5:7b"));
    }

    @Test
    void generatePhonetic_validRequest_returnsThreeOptions() throws Exception {
        List<String> options = List.of(
                "moh-HAM-mad AH-meer bin AH-mad",
                "moo-HAM-mad ah-MEER bin AH-mad",
                "moh-HAM-mud AH-meer bin AH-mud"
        );
        when(ollamaPhoneticService.generatePhoneticOptions("Muhammad Amir bin Ahmad")).thenReturn(options);
        when(ollamaPhoneticService.getConfiguredModel()).thenReturn("qwen2.5:7b");

        mockMvc.perform(post("/api/phonetics/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"legalName\":\"Muhammad Amir bin Ahmad\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.legalName").value("Muhammad Amir bin Ahmad"))
                .andExpect(jsonPath("$.phoneticSpelling").value("moh-HAM-mad AH-meer bin AH-mad"))
                .andExpect(jsonPath("$.phoneticOptions.length()").value(3))
                .andExpect(jsonPath("$.phoneticOptions[1]").value("moo-HAM-mad ah-MEER bin AH-mad"))
                .andExpect(jsonPath("$.model").value("qwen2.5:7b"));
    }

    @Test
    void generatePhonetic_missingName_returns400() throws Exception {
        mockMvc.perform(post("/api/phonetics/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"legalName\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Graduate name is required."));
    }

    @Test
    void generateForStudent_persistsThreeOptionsAndReturnsStudent() throws Exception {
        Student student = new Student();
        student.setId(5L);
        student.setStudentId("S76105");
        student.setLegalName("Tan Wei Ming");

        List<String> options = List.of("TAHN WAY MING", "TAHN WEY MING", "TAN WAY MING");
        StudentIntakeResponse updated = new StudentIntakeResponse(
                5L, "S76105", "Tan Wei Ming", "BCS", "FSKM",
                Student.READINESS_IN_PROGRESS, null, false, true, options.get(0), options
        );

        when(studentRepository.findById(5L)).thenReturn(Optional.of(student));
        when(ollamaPhoneticService.generatePhoneticOptions("Tan Wei Ming", List.of())).thenReturn(options);
        when(studentManagementService.updatePhoneticSpelling(5L, options.get(0), options)).thenReturn(updated);

        mockMvc.perform(post("/api/phonetics/students/5/generate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.phoneticSpelling").value("TAHN WAY MING"))
                .andExpect(jsonPath("$.phoneticOptions.length()").value(3))
                .andExpect(jsonPath("$.hasPronunciation").value(true));
    }

    @Test
    void batchGenerate_skipsExistingWhenOverwriteFalseAndGeneratesThreeOptionsForMissing() throws Exception {
        Student withPhonetic = new Student();
        withPhonetic.setId(1L);
        withPhonetic.setStudentId("S76101");
        withPhonetic.setLegalName("Nurul Aina");
        withPhonetic.setPhoneticSpelling("NOO-rool AY-nah");

        Student missingPhonetic = new Student();
        missingPhonetic.setId(2L);
        missingPhonetic.setStudentId("S76102");
        missingPhonetic.setLegalName("Chong Xin Yi");

        List<String> options = List.of("CHONG SHIN YEE", "CHONG SEEN YEE", "CHONG SHIN EE");
        when(studentRepository.findAllById(List.of(1L, 2L))).thenReturn(List.of(withPhonetic, missingPhonetic));
        when(ollamaPhoneticService.generatePhoneticOptions("Chong Xin Yi", List.of())).thenReturn(options);
        when(ollamaPhoneticService.getConfiguredModel()).thenReturn("qwen2.5:7b");

        mockMvc.perform(post("/api/phonetics/batch-generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentIds\":[1,2],\"overwriteExisting\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProcessed").value(2))
                .andExpect(jsonPath("$.generatedCount").value(1))
                .andExpect(jsonPath("$.skippedCount").value(1))
                .andExpect(jsonPath("$.failedCount").value(0))
                .andExpect(jsonPath("$.results[0].status").value("SKIPPED"))
                .andExpect(jsonPath("$.results[1].status").value("GENERATED"))
                .andExpect(jsonPath("$.results[1].phoneticSpelling").value("CHONG SHIN YEE"))
                .andExpect(jsonPath("$.results[1].phoneticOptions.length()").value(3));

        verify(studentManagementService).updatePhoneticSpelling(2L, "CHONG SHIN YEE", options);
        verify(studentManagementService, never()).updatePhoneticSpelling(eq(1L), any(), any());
    }
}
