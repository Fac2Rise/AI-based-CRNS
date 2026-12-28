package com.aiBased.convo_host.repository;

import com.aiBased.convo_host.dto.ActiveEmbeddingProjection;
import com.aiBased.convo_host.dto.StudentIntakeProjection;
import com.aiBased.convo_host.model.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {

    Optional<Student> findByLegalName(String legalName);

    Optional<Student> findByUsername(String username);

    // Used to determine who is next in the physical stage lineup
    List<Student> findAllByOrderByWalkingOrderAsc();

    @Query(value = """
            SELECT
                s.legal_name AS "studentName",
                CAST(s.face_embedding AS TEXT) AS "embedding"
            FROM students s
            WHERE s.face_embedding IS NOT NULL
            """, nativeQuery = true)
    List<ActiveEmbeddingProjection> findStudentsWithEmbeddings();

    Student findByStudentId(String studentId);

    List<Student> findAllByStudentIdIn(Collection<String> studentIds);

    @Query(value = """
            SELECT
                s.id AS "id",
                s.student_id AS "matricNumber",
                s.legal_name AS "studentName",
                s.degree AS "programme",
                s.faculty AS "faculty",
                s.intake_readiness AS "intakeReadiness",
                s.last_upload AS "lastUpload",
                ((s.ref_photo_path IS NOT NULL AND BTRIM(s.ref_photo_path) <> '') OR s.face_embedding IS NOT NULL) AS "hasReferencePhotos",
                (s.phonetic_spelling IS NOT NULL AND BTRIM(s.phonetic_spelling) <> '') AS "hasPronunciation",
                s.phonetic_spelling AS "phoneticSpelling",
                s.phonetic_options AS "phoneticOptions"
            FROM students s
            ORDER BY s.last_upload DESC NULLS LAST, s.id DESC
            """, nativeQuery = true)
    List<StudentIntakeProjection> findAllIntakeRecords();

    @Query(value = """
            SELECT
                s.id AS "id",
                s.student_id AS "matricNumber",
                s.legal_name AS "studentName",
                s.degree AS "programme",
                s.faculty AS "faculty",
                s.intake_readiness AS "intakeReadiness",
                s.last_upload AS "lastUpload",
                ((s.ref_photo_path IS NOT NULL AND BTRIM(s.ref_photo_path) <> '') OR s.face_embedding IS NOT NULL) AS "hasReferencePhotos",
                (s.phonetic_spelling IS NOT NULL AND BTRIM(s.phonetic_spelling) <> '') AS "hasPronunciation",
                s.phonetic_spelling AS "phoneticSpelling",
                s.phonetic_options AS "phoneticOptions"
            FROM students s
            WHERE s.id = :id
            """, nativeQuery = true)
    Optional<StudentIntakeProjection> findIntakeRecordById(@Param("id") Long id);
}
