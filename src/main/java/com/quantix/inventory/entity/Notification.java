package com.quantix.inventory.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, length = 1000)
    private String description;

    @Column(nullable = false, length = 50)
    private String category; // alerts, info, activities

    @Column(nullable = false, length = 32)
    private String priority; // high, medium, info, low

    @Column(name = "time_label", length = 64)
    private String timeLabel;

    @Column(length = 64)
    private String icon;

    @Column(length = 32)
    private String color;

    @Column(nullable = false)
    private boolean unread;

    @Column(nullable = false)
    private boolean dismissed;

    @Column(name = "event_key", length = 160)
    private String eventKey;

    @Column(name = "action_url")
    private String actionUrl;

    @Column(name = "action_text")
    private String actionText;

    @JsonIgnore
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
        if (timeLabel == null || timeLabel.isBlank()) {
            timeLabel = "Just now";
        }
    }
}

