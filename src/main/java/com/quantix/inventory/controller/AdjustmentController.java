package com.quantix.inventory.controller;

import com.quantix.inventory.dto.AdjustmentDto;
import com.quantix.inventory.service.AdjustmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/adjustments")
@RequiredArgsConstructor
public class AdjustmentController {

    private final AdjustmentService adjustmentService;

    @GetMapping
    public ResponseEntity<List<AdjustmentDto>> getAllAdjustments() {
        return ResponseEntity.ok(adjustmentService.getAllAdjustmentDtos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<AdjustmentDto> getAdjustmentById(@PathVariable Long id) {
        return ResponseEntity.ok(adjustmentService.getAdjustmentDtoById(id));
    }

    @PostMapping
    public ResponseEntity<AdjustmentDto> createAdjustment(@Valid @RequestBody AdjustmentDto adjustment) {
        return ResponseEntity.ok(adjustmentService.createAdjustmentDto(adjustment));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AdjustmentDto> updateAdjustment(@PathVariable Long id, @Valid @RequestBody AdjustmentDto adjustment) {
        return ResponseEntity.ok(adjustmentService.updateAdjustmentDto(id, adjustment));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAdjustment(@PathVariable Long id) {
        adjustmentService.deleteAdjustment(id);
        return ResponseEntity.noContent().build();
    }
}
