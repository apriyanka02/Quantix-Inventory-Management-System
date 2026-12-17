package com.quantix.inventory.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WarehouseRequest {
    private String name;
    private String code;
    private String location;
    private Integer capacity;
    private Integer used;
    private String status;
    private String manager;
}
