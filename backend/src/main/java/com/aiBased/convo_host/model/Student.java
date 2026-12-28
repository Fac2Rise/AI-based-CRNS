package com.aiBased.convo_host.model;

import com.aiBased.convo_host.util.VectorConverter;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnTransformer;

import java.time.LocalDateTime;
import java.util.Set;

@Entity
@Table(name = "students")
@Data
@NoArgsConstructor
public class Student extends User {

    public static final String READINESS_READY = "Ready";
    public static final String READINESS_IN_PROGRESS = "In Progress";
    public static final String READINESS_NEEDS_REVIEW = "Needs Review";
    public static final String READINESS_NOT_STARTED = "Not Started";

    public static final Set<String> VALID_READINESS_STATUSES = Set.of(
            READINESS_READY,
            READINESS_IN_PROGRESS,
            READINESS_NEEDS_REVIEW,
            READINESS_NOT_STARTED
    );

    public Student(String username, String password, String studentId, String legalName, String degree, Integer walkingOrder, String refPhotoPath, float[] faceEmbedding) {
        super(username, password);
        this.studentId = studentId;
        this.legalName = legalName;
        this.degree = degree;
        this.walkingOrder = walkingOrder;
        this.refPhotoPath = refPhotoPath;
        this.faceEmbedding = faceEmbedding;
        this.intakeReadiness = deriveIntakeReadiness(hasReferencePhotos(), hasPronunciation());
    }

    @Column(name = "student_id", unique = true)
    private String studentId;

    @Column(nullable = false)
    private String legalName;

    @Column(name = "phonetic_spelling")
    private String phoneticSpelling;

    @Column(name = "phonetic_options", columnDefinition = "TEXT")
    private String phoneticOptions;

    private String degree;

    @Column(name = "walking_order", unique = true)
    private Integer walkingOrder;

    @Column(name = "ref_photo_path")
    private String refPhotoPath;

    // Maps the 512-dimensional InsightFace embedding to the pgvector extension with explicit casting
    @Convert(converter = VectorConverter.class)
    @ColumnTransformer(write = "?::vector")
    @Column(name = "face_embedding", columnDefinition = "vector(512)")
    private float[] faceEmbedding;

    @Column(name = "faculty")
    private String faculty;

    @Column(name = "intake_readiness")
    private String intakeReadiness = READINESS_NOT_STARTED;

    @Column(name = "last_upload")
    private LocalDateTime lastUpload;

    public boolean hasReferencePhotos() {
        return (refPhotoPath != null && !refPhotoPath.isBlank()) || faceEmbedding != null;
    }

    public boolean hasPronunciation() {
        return phoneticSpelling != null && !phoneticSpelling.isBlank();
    }

    public static boolean isValidIntakeReadiness(String status) {
        return status != null && VALID_READINESS_STATUSES.contains(status);
    }

    public static String deriveIntakeReadiness(boolean hasReferencePhotos, boolean hasPronunciation) {
        if (hasReferencePhotos && hasPronunciation) {
            return READINESS_NEEDS_REVIEW;
        }
        if (hasReferencePhotos || hasPronunciation) {
            return READINESS_IN_PROGRESS;
        }
        return READINESS_NOT_STARTED;
    }

    @Override
    public String getRole() {
        return "STUDENT";
    }
}
