package com.aiBased.convo_host.service;

import com.aiBased.convo_host.model.StudentUpdateEvent;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class RedisPublisherService {

    private final StringRedisTemplate redisTemplate;
    private final JsonMapper jsonMapper;

    private static final String CHANNEL_NAME = "student_updates";

    public RedisPublisherService(StringRedisTemplate redisTemplate, JsonMapper jsonMapper) {
        this.redisTemplate = redisTemplate;
        this.jsonMapper = jsonMapper;
    }

    public void publishStudentAdded(String studentName, float[] faceEmbedding) {
        try {
            // 1. Construct the payload
            StudentUpdateEvent event = new StudentUpdateEvent(studentName, faceEmbedding);

            // 2. Convert the Java object to a JSON string
            String jsonPayload = jsonMapper.writeValueAsString(event);

            // 3. Publish to Redis
            redisTemplate.convertAndSend(CHANNEL_NAME, jsonPayload);

            System.out.println("Published live update to Redis for: " + studentName);

        } catch (JacksonException e) { // Updated exception handling
            System.err.println("Failed to serialize student event: " + e.getMessage());
        }
    }
}
