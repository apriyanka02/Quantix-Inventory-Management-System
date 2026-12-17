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
public class PurchaseOrderDto {
    private Long id;

    @NotBlank(message = "PO number is required")
    private String poNumber;

    @NotBlank(message = "Supplier is required")
    private String supplier;

    private String orderDate;
    private String expectedDelivery;
    private Integer itemsCount;
    private Double totalAmount;
    private String status;
    private String productName;
    private Integer quantity;
    private String warehouse;
    private LocalDateTime createdAt;
}

