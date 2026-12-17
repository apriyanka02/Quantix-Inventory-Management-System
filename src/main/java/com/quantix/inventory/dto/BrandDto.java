package com.quantix.inventory.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BrandDto {
    private Long id;

    @NotBlank(message = "Brand name is required")
    private String name;

    private String status;
    private String category;
    private String icon;
    private String color;
    private String bg;
    private LocalDateTime createdAt;
}

