package com.aiBased.convo_host.model;

import jakarta.persistence.*;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "ceremony")
@NoArgsConstructor
public class Ceremony {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ceremony_name", nullable = false, unique = true)
    private String ceremonyName;

}
