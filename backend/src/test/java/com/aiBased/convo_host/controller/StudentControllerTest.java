package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.ActiveEmbeddingProjection;
import com.aiBased.convo_host.dto.StudentIntakeResponse;
import com.aiBased.convo_host.dto.UpdateStudentRequest;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.service.StudentManagementService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class StudentControllerTest {

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private StudentManagementService studentManagementService;

    @Mock
    private PasswordEncoder passwordEncoder;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        StudentController controller = new StudentController(
                studentRepository,
                studentManagementService,
                passwordEncoder
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void getStudents_returnsProjectedIntakeRecords() throws Exception {
        StudentIntakeResponse record = new StudentIntakeResponse(
                1L,
                "S76104",
                "Nurul Aina binti Mohd Razak",
                "Bachelor of Computer Science (Software Engineering)",
                "Faculty of Computer Science and Mathematics (FSKM)",
                Student.READINESS_READY,
                LocalDateTime.of(2026, 12, 7, 14, 15),
                true,
                true
        );
        when(studentManagementService.getStudentIntakeRecords(null, null))
                .thenReturn(List.of(record));

        mockMvc.perform(get("/api/students"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].matricNumber").value("S76104"))
                .andExpect(jsonPath("$[0].studentName").value("Nurul Aina binti Mohd Razak"))
                .andExpect(jsonPath("$[0].programme").value("Bachelor of Computer Science (Software Engineering)"))
                .andExpect(jsonPath("$[0].faculty").value("Faculty of Computer Science and Mathematics (FSKM)"))
                .andExpect(jsonPath("$[0].intakeReadiness").value("Ready"))
                .andExpect(jsonPath("$[0].hasReferencePhotos").value(true))
                .andExpect(jsonPath("$[0].hasPronunciation").value(true));
    }

    @Test
    void getStudent_missingId_returns404() throws Exception {
        when(studentManagementService.getStudentIntakeRecord(42L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/students/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Student not found."));
    }

    @Test
    void updateIntakeReadiness_validRequest_returns200() throws Exception {
        StudentIntakeResponse updated = new StudentIntakeResponse(
                1L, "S76104", "Nurul Aina", "BCS",
                "Faculty of Computer Science and Mathematics (FSKM)",
                Student.READINESS_READY,
                LocalDateTime.of(2026, 12, 7, 14, 15),
                true, true
        );
        when(studentManagementService.updateIntakeReadiness(1L, "Ready")).thenReturn(updated);

        mockMvc.perform(patch("/api/students/1/readiness")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"intakeReadiness\":\"Ready\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.intakeReadiness").value("Ready"));
    }

    @Test
    void updateIntakeReadiness_invalidStatus_returns400() throws Exception {
        when(studentManagementService.updateIntakeReadiness(1L, "Invalid"))
                .thenThrow(new IllegalArgumentException("Invalid intakeReadiness value."));

        mockMvc.perform(patch("/api/students/1/readiness")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"intakeReadiness\":\"Invalid\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid intakeReadiness value."));
    }

    @Test
    void createStudent_validRequest_returns201() throws Exception {
        StudentIntakeResponse created = new StudentIntakeResponse(
                10L,
                "S76500",
                "Aisyah Humaira",
                "Bachelor of Computer Science",
                "Faculty of Computer Science and Mathematics (FSKM)",
                Student.READINESS_NOT_STARTED,
                null,
                false,
                false
        );
        when(studentManagementService.createStudent(any(UpdateStudentRequest.class)))
                .thenReturn(created);

        mockMvc.perform(post("/api/students")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "studentName": "Aisyah Humaira",
                                  "matricNumber": "S76500",
                                  "programme": "Bachelor of Computer Science",
                                  "faculty": "Faculty of Computer Science and Mathematics (FSKM)",
                                  "intakeReadiness": "Not Started"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.matricNumber").value("S76500"))
                .andExpect(jsonPath("$.studentName").value("Aisyah Humaira"))
                .andExpect(jsonPath("$.intakeReadiness").value("Not Started"));
    }

    @Test
    void createStudentWithPhoto_validMultipart_returns201() throws Exception {
        StudentIntakeResponse created = new StudentIntakeResponse(
                11L,
                "S76501",
                "Farah Nabilah",
                "BCS",
                "Faculty of Computer Science and Mathematics (FSKM)",
                Student.READINESS_IN_PROGRESS,
                LocalDateTime.of(2026, 12, 17, 14, 0),
                true,
                false
        );
        when(studentManagementService.createStudent(any(UpdateStudentRequest.class), eq("photo.jpg"), any(byte[].class)))
                .thenReturn(created);

        MockMultipartFile photo = new MockMultipartFile("file", "photo.jpg", "image/jpeg", new byte[]{1, 2, 3});

        mockMvc.perform(multipart("/api/students")
                        .file(photo)
                        .param("studentName", "Farah Nabilah")
                        .param("matricNumber", "S76501")
                        .param("programme", "BCS")
                        .param("faculty", "Faculty of Computer Science and Mathematics (FSKM)")
                        .param("intakeReadiness", "In Progress"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(11))
                .andExpect(jsonPath("$.matricNumber").value("S76501"))
                .andExpect(jsonPath("$.hasReferencePhotos").value(true));
    }

    @Test
    void updateStudent_validRequest_returns200() throws Exception {
        StudentIntakeResponse updated = new StudentIntakeResponse(
                1L,
                "S76999",
                "Nurul Aina Updated",
                "Bachelor of Computer Science",
                "Faculty of Computer Science and Mathematics (FSKM)",
                Student.READINESS_READY,
                LocalDateTime.of(2026, 12, 7, 14, 15),
                true,
                true
        );
        when(studentManagementService.updateStudent(eq(1L), any(UpdateStudentRequest.class)))
                .thenReturn(updated);

        mockMvc.perform(put("/api/students/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "studentName": "Nurul Aina Updated",
                                  "matricNumber": "S76999",
                                  "programme": "Bachelor of Computer Science",
                                  "faculty": "Faculty of Computer Science and Mathematics (FSKM)",
                                  "intakeReadiness": "Ready"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.studentName").value("Nurul Aina Updated"))
                .andExpect(jsonPath("$.matricNumber").value("S76999"))
                .andExpect(jsonPath("$.programme").value("Bachelor of Computer Science"))
                .andExpect(jsonPath("$.faculty").value("Faculty of Computer Science and Mathematics (FSKM)"))
                .andExpect(jsonPath("$.intakeReadiness").value("Ready"));
    }

    @Test
    void updateStudent_invalidRequest_returns400() throws Exception {
        when(studentManagementService.updateStudent(eq(1L), any(UpdateStudentRequest.class)))
                .thenThrow(new IllegalArgumentException("Student name and matric number are required."));

        mockMvc.perform(put("/api/students/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentName\":\"\",\"matricNumber\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Student name and matric number are required."));
    }

    @Test
    void updateStudent_missingId_returns404() throws Exception {
        when(studentManagementService.updateStudent(eq(99L), any(UpdateStudentRequest.class)))
                .thenThrow(new StudentManagementService.StudentNotFoundException("Student not found."));

        mockMvc.perform(put("/api/students/99")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"studentName\":\"Alice\",\"matricNumber\":\"S76104\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Student not found."));
    }

    @Test
    void deleteStudent_existingId_returns204() throws Exception {
        mockMvc.perform(delete("/api/students/1"))
                .andExpect(status().isNoContent());

        verify(studentManagementService).deleteStudent(1L);
    }

    @Test
    void getActiveEmbeddings_returnsProjectedStudentVectors() throws Exception {
        ActiveEmbeddingProjection projection = new ActiveEmbeddingProjection() {
            @Override
            public String getStudentName() {
                return "Nurul Aina binti Mohd Razak";
            }

            @Override
            public String getEmbedding() {
                return "[0.25, -0.5, 0.75]";
            }
        };
        when(studentRepository.findStudentsWithEmbeddings()).thenReturn(List.of(projection));

        mockMvc.perform(get("/api/students/active-embeddings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentName").value("Nurul Aina binti Mohd Razak"))
                .andExpect(jsonPath("$[0].embedding[0]").value(0.25))
                .andExpect(jsonPath("$[0].embedding[1]").value(-0.5))
                .andExpect(jsonPath("$[0].embedding[2]").value(0.75));
    }

    @Test
    void deleteStudent_missingId_returns404() throws Exception {
        doThrow(new StudentManagementService.StudentNotFoundException("Student not found."))
                .when(studentManagementService).deleteStudent(99L);

        mockMvc.perform(delete("/api/students/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Student not found."));
    }
}
