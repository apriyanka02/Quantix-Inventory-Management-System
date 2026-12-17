package com.quantix.inventory.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductRequest {
    private String name;
    private String sku;
    private String category;
    private Double buyPrice;
    private Double sellPrice;
    private Integer quantity;
    private Integer threshold;
    private String description;
    private String image;
    private String lifecycleStatus;
    private String warehouse;
    private Integer reserved;
    private Integer damaged;
}
