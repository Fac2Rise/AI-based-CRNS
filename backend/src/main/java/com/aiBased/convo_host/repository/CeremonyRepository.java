package com.aiBased.convo_host.repository;

import com.aiBased.convo_host.model.Ceremony;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CeremonyRepository extends JpaRepository<Ceremony, Long> {


}
