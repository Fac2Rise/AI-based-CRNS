package com.aiBased.convo_host.model;
import jakarta.persistence.Entity;
import jakarta.persistence.*;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "faculty")
@NoArgsConstructor
public class Faculty {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "faculty_name")
    private String facultyName;

    @OneToOne(mappedBy = "faculty")
    private Programme programme;
}
