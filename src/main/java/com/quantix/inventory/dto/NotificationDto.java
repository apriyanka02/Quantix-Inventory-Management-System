package com.quantix.inventory.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationDto {
    private Long id;
    private String title;
    private String description;
    private String category; // alerts, info, activities
    private String priority; // high, medium, info, low
    private String time;
    private String icon;
    private String color;
    private boolean unread;
    private String actionUrl;
    private String actionText;
}

