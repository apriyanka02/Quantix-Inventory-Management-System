package com.quantix.inventory.controller;

import com.quantix.inventory.dto.PurchaseOrderDto;
import com.quantix.inventory.service.PurchaseOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/purchase-orders")
@RequiredArgsConstructor
public class PurchaseOrderController {

    private final PurchaseOrderService purchaseOrderService;

    @GetMapping
    public ResponseEntity<List<PurchaseOrderDto>> getAllOrders() {
        return ResponseEntity.ok(purchaseOrderService.getAllOrderDtos());
    }

    @GetMapping("/{id}")
    public ResponseEntity<PurchaseOrderDto> getOrderById(@PathVariable Long id) {
        return ResponseEntity.ok(purchaseOrderService.getOrderDtoById(id));
    }

    @PostMapping
    public ResponseEntity<PurchaseOrderDto> createOrder(@Valid @RequestBody PurchaseOrderDto order) {
        return ResponseEntity.ok(purchaseOrderService.createOrderDto(order));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PurchaseOrderDto> updateOrder(@PathVariable Long id, @Valid @RequestBody PurchaseOrderDto order) {
        return ResponseEntity.ok(purchaseOrderService.updateOrderDto(id, order));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<PurchaseOrderDto> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        return ResponseEntity.ok(purchaseOrderService.updateStatusDto(id, newStatus));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteOrder(@PathVariable Long id) {
        purchaseOrderService.deleteOrder(id);
        return ResponseEntity.noContent().build();
    }
}
