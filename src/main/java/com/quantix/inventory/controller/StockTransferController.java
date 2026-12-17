package com.quantix.inventory.controller;

import com.quantix.inventory.dto.StockTransferDto;
import com.quantix.inventory.service.StockTransferService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stock-transfers")
@RequiredArgsConstructor
public class StockTransferController {

    private final StockTransferService stockTransferService;

    @GetMapping
    public ResponseEntity<List<StockTransferDto>> getAllTransfers() {
        return ResponseEntity.ok(stockTransferService.getAllTransferDtos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<StockTransferDto> getTransferById(@PathVariable Long id) {
        return ResponseEntity.ok(stockTransferService.getTransferDtoById(id));
    }

    @PostMapping
    public ResponseEntity<StockTransferDto> createTransfer(@Valid @RequestBody StockTransferDto transfer) {
        return ResponseEntity.ok(stockTransferService.createTransferDto(transfer));
    }

    @PutMapping("/{id}")
    public ResponseEntity<StockTransferDto> updateTransfer(@PathVariable Long id, @Valid @RequestBody StockTransferDto transfer) {
        return ResponseEntity.ok(stockTransferService.updateTransferDto(id, transfer));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransfer(@PathVariable Long id) {
        stockTransferService.deleteTransfer(id);
        return ResponseEntity.noContent().build();
    }
}
