package com.aiBased.convo_host.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Inheritance(strategy = InheritanceType.JOINED) // or InheritanceType.SINGLE_TABLE
@Getter
@Setter
@NoArgsConstructor
public abstract class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "username", nullable = false, unique = true)
    private String username;

    @Column(name = "password", nullable = false)
    private String password; // BCrypt hash

    public User(String username, String password) {
        this.username = username;
        this.password = password;
    }

    // Abstract method: each subclass defines its own role/permissions
    public abstract String getRole();
}



