package com.quantix.inventory.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WarehouseStatsDto {
    private Long totalWarehouses;
    private Long totalCapacity;
    private Long utilizedCapacity;
    private Long availableCapacity;
    private Double utilizationPercentage;
    private Double availablePercentage;
}
