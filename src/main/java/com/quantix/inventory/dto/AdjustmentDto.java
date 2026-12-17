package com.quantix.inventory.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdjustmentDto {
    private Long id;

    @NotBlank(message = "Adjustment number is required")
    private String adjustmentNumber;

    @NotBlank(message = "Product name is required")
    private String productName;

    private String sku;
    private String warehouse;

    @NotNull(message = "Quantity is required")
    private Integer quantity;

    private String reason;
    private String status;
    private String adjustmentDate;
    private LocalDateTime createdAt;
}

