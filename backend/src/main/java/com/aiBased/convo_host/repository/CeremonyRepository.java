package com.aiBased.convo_host.repository;

import com.aiBased.convo_host.model.Ceremony;
import com.aiBased.convo_host.model.CeremonyStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public interface CeremonyRepository extends JpaRepository<Ceremony, Long> {

    @Query("""
            SELECT COUNT(c) > 0                                                                                                                     \s
                        FROM Ceremony c                                                                                                                         \s
                        WHERE c.status = :status AND c.startTime < :windowEnd AND c.endTime > :windowStart AND (:excludeId IS NULL OR c.id <> :excludeId)
            """)
    boolean existsConflictingSession(
            @Param("status") CeremonyStatus status,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd,
            @Param("excludeId") Long excludeId
    );

    boolean existsByCeremonyNameIgnoreCase (String ceremonyName);
}
