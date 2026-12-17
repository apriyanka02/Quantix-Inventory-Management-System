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
public class StockTransferDto {
    private Long id;

    @NotBlank(message = "Transfer number is required")
    private String transferNumber;

    @NotBlank(message = "Source warehouse is required")
    private String sourceWarehouse;

    @NotBlank(message = "Destination warehouse is required")
    private String destinationWarehouse;

    @NotBlank(message = "Product name is required")
    private String productName;

    private String sku;

    @NotNull(message = "Transfer quantity is required")
    private Integer quantity;

    private String status;
    private String transferDate;
    private LocalDateTime createdAt;
}

