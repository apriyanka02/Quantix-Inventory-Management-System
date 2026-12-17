package com.quantix.inventory.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "adjustments")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Adjustment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String adjustmentNumber;

    @Column(nullable = false)
    private String productName;

    @Column
    private String sku;

    @Column(nullable = false)
    private String warehouse;

    @Column(nullable = false)
    private Integer quantity; // positive or negative adjustment

    @Column(nullable = false)
    private String reason; // Damaged, Physical Count Discrepancy, Return, etc.

    @Column(nullable = false)
    private String status; // Completed, Pending

    @Column(nullable = false)
    private String adjustmentDate;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (status == null) {
            status = "Completed";
        }
    }
}

