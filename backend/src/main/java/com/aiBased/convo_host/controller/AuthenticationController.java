package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.JwtResponse;
import com.aiBased.convo_host.dto.LoginRequest;
import com.aiBased.convo_host.model.Student;
import com.aiBased.convo_host.model.User;
import com.aiBased.convo_host.repository.StudentRepository;
import com.aiBased.convo_host.repository.UserRepository;
import com.aiBased.convo_host.util.JwtUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthenticationController {

    public static final String INVALID_CREDENTIALS_MESSAGE = "Invalid username or password";

    // Pre-computed BCrypt hash so unknown-username lookups perform password hashing work too.
    private static final String DUMMY_PASSWORD_HASH =
            "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;

    public AuthenticationController(
            UserRepository userRepository,
            StudentRepository studentRepository,
            PasswordEncoder passwordEncoder,
            JwtUtils jwtUtils) {
        this.userRepository = userRepository;
        this.studentRepository = studentRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtils = jwtUtils;
    }

    @PostMapping("/login")
    public ResponseEntity<?> authenticateUser(@RequestBody(required = false) LoginRequest loginRequest) {
        if (loginRequest == null) {
            return invalidCredentialsResponse();
        }

        String identifier = loginRequest.getUsername();
        String rawPassword = loginRequest.getPassword();

        if (identifier == null || identifier.isBlank() || rawPassword == null || rawPassword.isEmpty()) {
            return invalidCredentialsResponse();
        }

        // 1. Try finding by username (Staff or Student)
        Optional<User> userOptional = userRepository.findByUsername(identifier);

        // 2. If not found by username, try looking up Student by studentId
        if (userOptional.isEmpty()) {
            Student student = studentRepository.findByStudentId(identifier);
            if (student != null) {
                userOptional = Optional.of(student);
            }
        }

        // 3. Verify user and password, returning identical status/message on any credential mismatch
        if (userOptional.isEmpty()) {
            passwordEncoder.matches(rawPassword, DUMMY_PASSWORD_HASH);
            return invalidCredentialsResponse();
        }

        User user = userOptional.get();
        String storedPassword = user.getPassword();
        if (storedPassword == null || !passwordEncoder.matches(rawPassword, storedPassword)) {
            return invalidCredentialsResponse();
        }

        String role = user.getRole(); // Polymorphic: "STAFF" or "STUDENT" or "ADMIN"
        String jwt = jwtUtils.generateJwtToken(user.getUsername(), role);

        String studentId = null;
        String studentName = null;
        if (user instanceof Student student) {
            studentId = student.getStudentId();
            studentName = student.getLegalName();
        }

        return ResponseEntity.ok(new JwtResponse(jwt, user.getUsername(), role, studentId, studentName));
    }

    private ResponseEntity<Map<String, String>> invalidCredentialsResponse() {
        return ResponseEntity
                .status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", INVALID_CREDENTIALS_MESSAGE));
    }
}
