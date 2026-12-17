package com.quantix.inventory.controller;

import com.quantix.inventory.dto.SaleTransactionDto;
import com.quantix.inventory.service.SaleService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
public class SaleController {

    private final SaleService saleService;

    @GetMapping
    public ResponseEntity<List<SaleTransactionDto>> getAllSales() {
        return ResponseEntity.ok(saleService.getAllSaleDtos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SaleTransactionDto> getSaleById(@PathVariable Long id) {
        return ResponseEntity.ok(saleService.getSaleDtoById(id));
    }

    @PostMapping
    public ResponseEntity<SaleTransactionDto> createSale(@Valid @RequestBody SaleTransactionDto sale) {
        return ResponseEntity.ok(saleService.createSaleDto(sale));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SaleTransactionDto> updateSale(@PathVariable Long id, @Valid @RequestBody SaleTransactionDto sale) {
        return ResponseEntity.ok(saleService.updateSaleDto(id, sale));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSale(@PathVariable Long id) {
        saleService.deleteSale(id);
        return ResponseEntity.noContent().build();
    }
}
