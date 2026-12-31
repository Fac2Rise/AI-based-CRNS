package com.aiBased.convo_host.service;

import com.aiBased.convo_host.dto.CeremonyRequest;
import com.aiBased.convo_host.exception.CeremonyNotFoundException;
import com.aiBased.convo_host.exception.ScheduleConflictException;
import com.aiBased.convo_host.model.Ceremony;
import com.aiBased.convo_host.model.CeremonyStatus;
import com.aiBased.convo_host.repository.CeremonyRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Service
public class CeremonyService {

    private static final LocalTime EARLIEST_START = LocalTime.of(8, 0);
    private static final LocalTime LATEST_END = LocalTime.of(18, 0);
    private static final long REST_HOURS = 2;
    private final CeremonyRepository ceremonyRepository;

    public CeremonyService(CeremonyRepository ceremonyRepository) {
        this.ceremonyRepository = ceremonyRepository;
    }

    private void validateSchedule(LocalDateTime startTime, LocalDateTime endTime, Long excludeId, CeremonyStatus status) {
        // 1. Null check
        if (startTime == null || endTime == null) {
            throw new IllegalArgumentException("Start time and end time are required.");
        }

        // 2. Order + same-day check
        if (!endTime.isAfter(startTime)) {
            throw new IllegalArgumentException("End time must be after start time.");
        }
        if (!startTime.toLocalDate().equals(endTime.toLocalDate())) {
            throw new IllegalArgumentException("Session must start and end on the same day.");
        }

        // 3. Operating hours check (8:00 AM – 6:00 PM)
        if (startTime.toLocalTime().isBefore(EARLIEST_START) || endTime.toLocalTime().isAfter(LATEST_END)) {
            throw new IllegalArgumentException("Sessions must be between 8:00 AM and 6:00 PM.");
        }

        if (status != CeremonyStatus.COMPLETED) {
            // 4. Database conflict check (with 2-hour resting period)
            LocalDateTime windowStart = startTime.minusHours(REST_HOURS);
            LocalDateTime windowEnd = endTime.plusHours(REST_HOURS);

            boolean hasConflict = ceremonyRepository.existsConflictingSession(CeremonyStatus.SCHEDULED, windowStart, windowEnd, excludeId);
            if (hasConflict) {
                throw new ScheduleConflictException(
                        "Time slot conflicts with an existing scheduled session (2-hour rest period required)."
                );
            }
        }
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    public Ceremony createCeremony(CeremonyRequest ceremonyRequest) {

        if (ceremonyRequest == null) {
            throw new IllegalArgumentException("Ceremony is null.");
        }

        CeremonyStatus status = ceremonyRequest.status() != null
                ? ceremonyRequest.status()
                : CeremonyStatus.DRAFT;

        String name = ceremonyRequest.ceremonyName();
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Ceremony Name cannot be null or blank.");
        }

        String trimmedName = name.trim();
        if (ceremonyRepository.existsByCeremonyNameIgnoreCase(trimmedName)) {
            throw new IllegalArgumentException("Ceremony Name already exists in database.");
        }

        validateSchedule(ceremonyRequest.startTime(), ceremonyRequest.endTime(), null, status);
        Ceremony ceremony = new Ceremony();
        ceremony.setCeremonyName(trimmedName);
        ceremony.setStartTime(ceremonyRequest.startTime());
        ceremony.setEndTime(ceremonyRequest.endTime());
        ceremony.setStatus(status);

        return ceremonyRepository.save(ceremony);
    }

    public List<Ceremony> getAllCeremonies () {
        return ceremonyRepository.findAll();
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    public Ceremony updateCeremony (Long id, CeremonyRequest request) {

        if (request == null) {
            throw new IllegalArgumentException("Ceremony request is required.");
        }

        Ceremony ceremony = ceremonyRepository.findById(id)
                .orElseThrow(() -> new CeremonyNotFoundException("Ceremony not found."));

        CeremonyStatus status = request.status() != null
                ? request.status()
                : ceremony.getStatus();

        String name = request.ceremonyName();
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Ceremony Name cannot be null or blank.");
        }

        String trimmedName = name.trim();
        if (!ceremony.getCeremonyName().equalsIgnoreCase(trimmedName)
                && ceremonyRepository.existsByCeremonyNameIgnoreCase(trimmedName)) {
            throw new IllegalArgumentException("Ceremony Name already exists in database.");
        }

        validateSchedule(request.startTime(), request.endTime(), id, status);
        ceremony.setCeremonyName(trimmedName);
        ceremony.setStartTime(request.startTime());
        ceremony.setEndTime(request.endTime());
        ceremony.setStatus(status);

        return ceremonyRepository.save(ceremony);
    }
}
