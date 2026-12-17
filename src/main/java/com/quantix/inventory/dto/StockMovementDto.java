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
public class StockMovementDto {
    private Long id;

    @NotBlank(message = "Movement type is required")
    private String movementType;

    @NotBlank(message = "Product name is required")
    private String productName;

    private String sku;
    private String referenceNo;
    private String warehouse;
    private Integer quantityIn;
    private Integer quantityOut;
    private Integer balance;
    private String reason;
    private String performedBy;
    private LocalDateTime movementDate;
}

