package com.aiBased.convo_host.repository;

import com.aiBased.convo_host.dto.StudentFileResponse;
import com.aiBased.convo_host.model.StudentFile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentFileRepository extends JpaRepository<StudentFile, Long> {

    @Query("""
            SELECT new com.aiBased.convo_host.dto.StudentFileResponse(
                f.id, f.fileName, f.fileSize, f.contentType, f.status,
                f.uploadDate, f.recordsProcessed, f.errorMessage
            )
            FROM StudentFile f
            ORDER BY f.uploadDate DESC, f.id DESC
            """)
    List<StudentFileResponse> findAllMetadataOrderByUploadDateDesc();

    @Query("""
            SELECT new com.aiBased.convo_host.dto.StudentFileResponse(
                f.id, f.fileName, f.fileSize, f.contentType, f.status,
                f.uploadDate, f.recordsProcessed, f.errorMessage
            )
            FROM StudentFile f
            WHERE f.id = :id
            """)
    Optional<StudentFileResponse> findMetadataById(@Param("id") Long id);
}
