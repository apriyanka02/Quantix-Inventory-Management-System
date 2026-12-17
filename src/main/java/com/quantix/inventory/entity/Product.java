package com.quantix.inventory.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "products")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(nullable = false)
    private String name;
    
    @Column
    private String sku;
    
    @Column(nullable = false)
    private String category;
    
    @Column(nullable = false)
    private Double buyPrice;
    
    @Column(nullable = false)
    private Double sellPrice;
    
    @Column(nullable = false)
    private Integer quantity;
    
    @Column(nullable = false)
    private Integer threshold;
    
    @Column(length = 1000)
    private String description;
    
    private String image;

    @Column(name = "lifecycle_status", length = 32)
    private String lifecycleStatus;

    @Column(length = 120)
    private String warehouse;

    private Integer reserved;

    private Integer damaged;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
    
    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (lifecycleStatus == null || lifecycleStatus.isBlank()) {
            lifecycleStatus = "Active";
        }
        if (reserved == null) {
            reserved = 0;
        }
        if (damaged == null) {
            damaged = 0;
        }
    }
}
