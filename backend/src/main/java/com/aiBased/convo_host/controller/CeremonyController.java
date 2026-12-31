package com.aiBased.convo_host.controller;

import com.aiBased.convo_host.dto.CeremonyRequest;
import com.aiBased.convo_host.exception.CeremonyNotFoundException;
import com.aiBased.convo_host.exception.ScheduleConflictException;
import com.aiBased.convo_host.model.Ceremony;
import com.aiBased.convo_host.service.CeremonyService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ceremonies")
public class CeremonyController {

    private final CeremonyService ceremonyService;

    public CeremonyController(CeremonyService ceremonyService) {
        this.ceremonyService = ceremonyService;
    }

    @GetMapping
    public List<Ceremony> getCeremonies () {
        return ceremonyService.getAllCeremonies();
    }

    @PostMapping
    public ResponseEntity<Ceremony> saveCeremony (
            @RequestBody(required = false) CeremonyRequest ceremonyRequest
    ) {
        Ceremony created = ceremonyService.createCeremony(ceremonyRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Ceremony> updateCeremony(
            @PathVariable Long id,
            @RequestBody(required = false) CeremonyRequest request
    ) {
        return ResponseEntity.ok(ceremonyService.updateCeremony(id, request));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(ScheduleConflictException.class)
    public ResponseEntity<Map<String, String>> handleScheduleConflict(ScheduleConflictException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(CeremonyNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleCeremonyNotFound(CeremonyNotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("message", e.getMessage()));
    }
}
