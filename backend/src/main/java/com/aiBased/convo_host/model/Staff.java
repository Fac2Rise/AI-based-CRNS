package com.aiBased.convo_host.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Entity
@Table(name = "staff")
@Data
@NoArgsConstructor
public class Staff extends User {

    @Column(nullable = false)
    private String department;

    public Staff(String username, String password, String department) {
        super(username, password);
        this.department = department;
    }

    @Override
    public String getRole() {
        return "STAFF";
    }
}
