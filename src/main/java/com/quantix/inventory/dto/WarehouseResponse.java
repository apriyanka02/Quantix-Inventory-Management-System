package com.quantix.inventory.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WarehouseResponse {
    private Long id;
    private String name;
    private String code;
    private String location;
    private Integer capacity;
    private Integer used;
    private Integer available;
    private Double utilizationPercentage;
    private String status;
    private String manager;
    private LocalDateTime createdAt;
}
