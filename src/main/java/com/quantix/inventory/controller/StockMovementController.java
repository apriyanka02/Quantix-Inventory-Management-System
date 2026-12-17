package com.quantix.inventory.controller;

import com.quantix.inventory.dto.StockMovementDto;
import com.quantix.inventory.service.StockMovementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/stock-movements")
@RequiredArgsConstructor
public class StockMovementController {

    private final StockMovementService service;

    @GetMapping
    public ResponseEntity<Page<StockMovementDto>> getMovements(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String warehouse,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {
        return ResponseEntity.ok(service.getMovementDtos(search, type, warehouse, page, size));
    }

    @GetMapping("/analytics")
    public ResponseEntity<Map<String, Object>> getAnalytics(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String warehouse) {
        return ResponseEntity.ok(service.getAnalytics(search, type, warehouse));
    }

    @PostMapping
    public ResponseEntity<StockMovementDto> recordMovement(@Valid @RequestBody StockMovementDto movement) {
        return ResponseEntity.ok(service.recordMovementDto(movement));
    }

    @PutMapping("/{id}")
    public ResponseEntity<StockMovementDto> updateMovement(@PathVariable Long id, @RequestBody StockMovementDto movement) {
        return ResponseEntity.ok(service.updateMovementDto(id, movement));
    }
}
