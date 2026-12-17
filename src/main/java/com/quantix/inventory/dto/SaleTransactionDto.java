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
public class SaleTransactionDto {
    private Long id;

    @NotBlank(message = "Invoice number is required")
    private String invoiceNumber;

    @NotBlank(message = "Customer name is required")
    private String customerName;

    private String saleDate;
    private Double totalAmount;
    private String paymentStatus;
    private String salesChannel;
    private String productName;
    private Integer quantity;
    private String warehouse;
    private LocalDateTime createdAt;
}

