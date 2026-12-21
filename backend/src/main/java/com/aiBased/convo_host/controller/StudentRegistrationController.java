package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.service.RedisPublisherService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/students")
public class StudentRegistrationController {

    private final RedisPublisherService redisPublisher;

    public StudentRegistrationController(RedisPublisherService redisPublisher) {
        this.redisPublisher = redisPublisher;
    }

    @PostMapping("/add-late-registration")
    public String registerLateStudent(@RequestParam String name, @RequestBody float[] embedding) {
        // Save to PostgreSQL here...

        // Instantly push to the Python CV worker's RAM via Redis
        redisPublisher.publishStudentAdded(name, embedding);

        return "Student registered and synced to live camera.";
    }
}
