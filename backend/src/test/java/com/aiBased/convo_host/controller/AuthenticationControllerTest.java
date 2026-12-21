package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.model.Staff;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.repository.UserRepository;
import com.aiBased.convo_host.util.JwtUtils;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AuthenticationControllerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private StudentRepository studentRepository;

    @Mock
    private JwtUtils jwtUtils;

    private PasswordEncoder passwordEncoder;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        AuthenticationController controller = new AuthenticationController(
                userRepository,
                studentRepository,
                passwordEncoder,
                jwtUtils
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void login_unknownUsernameAndIncorrectPassword_returnIdenticalErrorResponse() throws Exception {
        Staff operator = new Staff("operator", passwordEncoder.encode("correct-password"), "Operations");

        when(userRepository.findByUsername("unknown-user")).thenReturn(Optional.empty());
        when(studentRepository.findByStudentId("unknown-user")).thenReturn(null);
        when(userRepository.findByUsername("operator")).thenReturn(Optional.of(operator));

        MvcResult unknownUserResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"unknown-user\",\"password\":\"any-password\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"))
                .andReturn();

        MvcResult wrongPasswordResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"operator\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"))
                .andReturn();

        assertEquals(
                unknownUserResult.getResponse().getStatus(),
                wrongPasswordResult.getResponse().getStatus()
        );
        assertEquals(
                unknownUserResult.getResponse().getContentAsString(),
                wrongPasswordResult.getResponse().getContentAsString()
        );
    }

    @Test
    void login_knownStudentIdWithWrongPassword_returnsSameInvalidCredentialsMessage() throws Exception {
        Student student = new Student(
                "s76104",
                passwordEncoder.encode("student-secret"),
                "S76104",
                "Nurul Aina",
                "BCS",
                1,
                null,
                null
        );

        when(userRepository.findByUsername("S76104")).thenReturn(Optional.empty());
        when(studentRepository.findByStudentId("S76104")).thenReturn(student);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"S76104\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"));
    }

    @Test
    void login_missingOrBlankCredentials_returnsSameInvalidCredentialsMessage() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"operator\",\"password\":null}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"   \",\"password\":\"password123\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"));

        mockMvc.perform(post("/api/auth/login"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid username or password"));
    }

    @Test
    void login_validStaffCredentials_returnsJwtResponse() throws Exception {
        Staff operator = new Staff("operator", passwordEncoder.encode("password123"), "Operations");

        when(userRepository.findByUsername("operator")).thenReturn(Optional.of(operator));
        when(jwtUtils.generateJwtToken("operator", "STAFF")).thenReturn("jwt-token-123");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"operator\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("jwt-token-123"))
                .andExpect(jsonPath("$.username").value("operator"))
                .andExpect(jsonPath("$.role").value("STAFF"));
    }

    @Test
    void login_validStudentIdCredentials_returnsJwtResponseWithStudentDetails() throws Exception {
        Student student = new Student(
                "s76104",
                passwordEncoder.encode("student-secret"),
                "S76104",
                "Nurul Aina",
                "BCS",
                1,
                null,
                null
        );

        when(userRepository.findByUsername("S76104")).thenReturn(Optional.empty());
        when(studentRepository.findByStudentId("S76104")).thenReturn(student);
        when(jwtUtils.generateJwtToken("s76104", "STUDENT")).thenReturn("student-jwt");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"S76104\",\"password\":\"student-secret\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("student-jwt"))
                .andExpect(jsonPath("$.username").value("s76104"))
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.studentId").value("S76104"))
                .andExpect(jsonPath("$.studentName").value("Nurul Aina"));
    }
}
