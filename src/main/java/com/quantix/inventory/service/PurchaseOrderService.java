package com.quantix.inventory.service;

import com.quantix.inventory.dto.PurchaseOrderDto;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.PurchaseOrder;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.PurchaseOrderRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class PurchaseOrderService {

    private final PurchaseOrderRepository purchaseOrderRepository;
    private final ProductRepository productRepository;
    private final StockMovementRepository stockMovementRepository;
    private final CurrentUserService currentUserService;

    public List<PurchaseOrder> getAllOrders() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return purchaseOrderRepository.findByUser(user);
    }

    public List<PurchaseOrderDto> getAllOrderDtos() {
        return getAllOrders().stream().map(this::toDto).toList();
    }

    public PurchaseOrder getOrderById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        PurchaseOrder order = purchaseOrderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Purchase order not found"));
        if (order.getUser() == null || !order.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this purchase order");
        }
        return order;
    }

    public PurchaseOrderDto getOrderDtoById(Long id) {
        return toDto(getOrderById(id));
    }

    @Transactional
    public PurchaseOrder createOrder(PurchaseOrder order) {
        User user = currentUserService.getRequiredCurrentUser();
        order.setUser(user);
        if (order.getOrderDate() == null || order.getOrderDate().isEmpty()) {
            order.setOrderDate(LocalDateTime.now().toLocalDate().toString());
        }
        if (order.getStatus() == null) {
            order.setStatus("Pending");
        }
        PurchaseOrder saved = purchaseOrderRepository.save(order);

        if ("Received".equalsIgnoreCase(saved.getStatus()) && saved.getQuantity() != null && saved.getQuantity() > 0) {
            applyStockIn(saved, user);
        }

        return saved;
    }

    @Transactional
    public PurchaseOrderDto createOrderDto(PurchaseOrderDto dto) {
        PurchaseOrder order = PurchaseOrder.builder()
                .poNumber(dto.getPoNumber())
                .supplier(dto.getSupplier())
                .orderDate(dto.getOrderDate())
                .expectedDelivery(dto.getExpectedDelivery())
                .itemsCount(dto.getItemsCount() != null ? dto.getItemsCount() : (dto.getQuantity() != null ? dto.getQuantity() : 1))
                .totalAmount(dto.getTotalAmount() != null ? dto.getTotalAmount() : 0.0)
                .status(dto.getStatus())
                .productName(dto.getProductName())
                .quantity(dto.getQuantity())
                .warehouse(dto.getWarehouse())
                .build();
        return toDto(createOrder(order));
    }

    @Transactional
    public PurchaseOrder updateStatus(Long id, String newStatus) {
        PurchaseOrder order = getOrderById(id);
        User user = currentUserService.getRequiredCurrentUser();
        String previousStatus = order.getStatus();

        if (!"Received".equalsIgnoreCase(previousStatus) && "Received".equalsIgnoreCase(newStatus)) {
            applyStockIn(order, user);
        }

        order.setStatus(newStatus);
        return purchaseOrderRepository.save(order);
    }

    @Transactional
    public PurchaseOrderDto updateStatusDto(Long id, String newStatus) {
        return toDto(updateStatus(id, newStatus));
    }

    @Transactional
    public PurchaseOrderDto updateOrderDto(Long id, PurchaseOrderDto dto) {
        PurchaseOrder existing = getOrderById(id);
        User user = currentUserService.getRequiredCurrentUser();
        String previousStatus = existing.getStatus();

        if (dto.getPoNumber() != null && !dto.getPoNumber().isBlank()) existing.setPoNumber(dto.getPoNumber().trim());
        if (dto.getSupplier() != null && !dto.getSupplier().isBlank()) existing.setSupplier(dto.getSupplier().trim());
        if (dto.getOrderDate() != null && !dto.getOrderDate().isBlank()) existing.setOrderDate(dto.getOrderDate().trim());
        if (dto.getExpectedDelivery() != null && !dto.getExpectedDelivery().isBlank()) existing.setExpectedDelivery(dto.getExpectedDelivery().trim());
        if (dto.getItemsCount() != null) existing.setItemsCount(dto.getItemsCount());
        if (dto.getQuantity() != null) existing.setQuantity(dto.getQuantity());
        if (dto.getTotalAmount() != null) existing.setTotalAmount(dto.getTotalAmount());
        if (dto.getProductName() != null && !dto.getProductName().isBlank()) existing.setProductName(dto.getProductName().trim());
        if (dto.getWarehouse() != null && !dto.getWarehouse().isBlank()) existing.setWarehouse(dto.getWarehouse().trim());

        String nextStatus = (dto.getStatus() != null && !dto.getStatus().isBlank()) ? dto.getStatus().trim() : previousStatus;
        if (!"Received".equalsIgnoreCase(previousStatus) && "Received".equalsIgnoreCase(nextStatus)) {
            applyStockIn(existing, user);
        }
        existing.setStatus(nextStatus);
        return toDto(purchaseOrderRepository.save(existing));
    }

    private void applyStockIn(PurchaseOrder order, User user) {
        if (order.getProductName() == null || order.getQuantity() == null || order.getQuantity() <= 0) {
            return;
        }

        Optional<Product> prodOpt = productRepository.findByUser(user).stream()
                .filter(p -> p.getName().equalsIgnoreCase(order.getProductName()))
                .findFirst();

        int balance = 0;
        String sku = "SKU-GEN";
        if (prodOpt.isPresent()) {
            Product prod = prodOpt.get();
            int newQty = (prod.getQuantity() != null ? prod.getQuantity() : 0) + order.getQuantity();
            prod.setQuantity(newQty);
            productRepository.save(prod);
            balance = newQty;
            if (prod.getSku() != null) sku = prod.getSku();
        }

        StockMovement movement = StockMovement.builder()
                .movementType("Stock In")
                .productName(order.getProductName())
                .sku(sku)
                .referenceNo("PO-RCV-" + order.getPoNumber() + "-" + System.currentTimeMillis())
                .warehouse(order.getWarehouse() != null ? order.getWarehouse() : "Main Warehouse")
                .quantityIn(order.getQuantity())
                .quantityOut(0)
                .balance(balance)
                .reason("Purchase Order Received (" + order.getPoNumber() + ")")
                .performedBy(user.getName())
                .user(user)
                .movementDate(LocalDateTime.now())
                .build();
        stockMovementRepository.save(movement);
    }

    public void deleteOrder(Long id) {
        PurchaseOrder order = getOrderById(id);
        purchaseOrderRepository.delete(order);
    }

    public PurchaseOrderDto toDto(PurchaseOrder po) {
        return PurchaseOrderDto.builder()
                .id(po.getId())
                .poNumber(po.getPoNumber())
                .supplier(po.getSupplier())
                .orderDate(po.getOrderDate())
                .expectedDelivery(po.getExpectedDelivery())
                .itemsCount(po.getItemsCount())
                .totalAmount(po.getTotalAmount())
                .status(po.getStatus())
                .productName(po.getProductName())
                .quantity(po.getQuantity())
                .warehouse(po.getWarehouse())
                .createdAt(po.getCreatedAt())
                .build();
    }
}
