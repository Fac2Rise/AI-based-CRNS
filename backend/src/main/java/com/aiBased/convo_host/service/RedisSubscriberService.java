package com.aiBased.convo_host.service;

import com.aiBased.convo_host.model.FaceMatchedEvent;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;

@Service
public class RedisSubscriberService implements MessageListener {

    private final JsonMapper jsonMapper;

    public RedisSubscriberService(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        try {
            // Redis sends messages as raw bytes, so we convert it to a string first
            String jsonPayload = new String(message.getBody(), StandardCharsets.UTF_8);
            String channel = new String(message.getChannel(), StandardCharsets.UTF_8);

            // Deserialize the JSON string back into our Java Record
            FaceMatchedEvent event = jsonMapper.readValue(jsonPayload, FaceMatchedEvent.class);

            System.out.println("\n[REDIS EVENT RECEIVED] Channel: " + channel);
            System.out.println("Match Confirmed -> Student: " + event.studentId() + " (Confidence: " + event.confidence() + ")");

            // -------------------------------------------------------------
            // TODO NEXT:
            // 1. Query PostgreSQL for phonetic spelling using event.studentId()
            // 2. Broadcast to React frontend via WebSockets
            // 3. Update the stage walking queue
            // -------------------------------------------------------------

        } catch (JacksonException e) {
            System.err.println("[REDIS ERROR] Failed to parse FaceMatchedEvent JSON payload: " + e.getMessage());
        }
    }
}
