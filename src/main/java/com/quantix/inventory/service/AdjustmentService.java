package com.quantix.inventory.service;

import com.quantix.inventory.dto.AdjustmentDto;
import com.quantix.inventory.entity.Adjustment;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.AdjustmentRepository;
import com.quantix.inventory.repository.ProductRepository;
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
public class AdjustmentService {

    private final AdjustmentRepository adjustmentRepository;
    private final ProductRepository productRepository;
    private final StockMovementRepository stockMovementRepository;
    private final CurrentUserService currentUserService;

    public List<Adjustment> getAllAdjustments() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return adjustmentRepository.findByUser(user);
    }

    public List<AdjustmentDto> getAllAdjustmentDtos() {
        return getAllAdjustments().stream().map(this::toDto).toList();
    }

    public Adjustment getAdjustmentById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        Adjustment adj = adjustmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Adjustment not found"));
        if (adj.getUser() == null || !adj.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this adjustment record");
        }
        return adj;
    }

    public AdjustmentDto getAdjustmentDtoById(Long id) {
        return toDto(getAdjustmentById(id));
    }

    @Transactional
    public Adjustment createAdjustment(Adjustment adjustment) {
        User user = currentUserService.getRequiredCurrentUser();
        adjustment.setUser(user);

        if (adjustment.getAdjustmentDate() == null || adjustment.getAdjustmentDate().isEmpty()) {
            adjustment.setAdjustmentDate(LocalDateTime.now().toLocalDate().toString());
        }

        Optional<Product> prodOpt = productRepository.findByUser(user).stream()
                .filter(p -> p.getName().equalsIgnoreCase(adjustment.getProductName()))
                .findFirst();

        int balance = 0;
        String sku = adjustment.getSku() != null ? adjustment.getSku() : "SKU-ADJ";
        if (prodOpt.isPresent()) {
            Product prod = prodOpt.get();
            int currentQty = prod.getQuantity() != null ? prod.getQuantity() : 0;
            int newQty = currentQty + adjustment.getQuantity();
            if (newQty < 0) {
                throw new BadRequestException(
                        "Adjustment would result in negative stock. Current: " + currentQty + ", change: " + adjustment.getQuantity());
            }
            prod.setQuantity(newQty);
            productRepository.save(prod);
            balance = newQty;
            if (prod.getSku() != null) sku = prod.getSku();
        }

        StockMovement movement = StockMovement.builder()
                .movementType("Adjustment")
                .productName(adjustment.getProductName())
                .sku(sku)
                .referenceNo("ADJ-" + adjustment.getAdjustmentNumber() + "-" + System.currentTimeMillis())
                .warehouse(adjustment.getWarehouse() != null ? adjustment.getWarehouse() : "Main Warehouse")
                .quantityIn(adjustment.getQuantity() > 0 ? adjustment.getQuantity() : 0)
                .quantityOut(adjustment.getQuantity() < 0 ? Math.abs(adjustment.getQuantity()) : 0)
                .balance(balance)
                .reason(adjustment.getReason() != null ? adjustment.getReason() : "Inventory Adjustment")
                .performedBy(user.getName())
                .user(user)
                .movementDate(LocalDateTime.now())
                .build();
        stockMovementRepository.save(movement);

        return adjustmentRepository.save(adjustment);
    }

    @Transactional
    public AdjustmentDto createAdjustmentDto(AdjustmentDto dto) {
        Adjustment entity = Adjustment.builder()
                .adjustmentNumber(dto.getAdjustmentNumber())
                .productName(dto.getProductName())
                .sku(dto.getSku())
                .warehouse(dto.getWarehouse() != null ? dto.getWarehouse() : "Main Warehouse")
                .quantity(dto.getQuantity())
                .reason(dto.getReason() != null ? dto.getReason() : "Inventory Adjustment")
                .status(dto.getStatus() != null ? dto.getStatus() : "Completed")
                .adjustmentDate(dto.getAdjustmentDate())
                .build();
        return toDto(createAdjustment(entity));
    }

    @Transactional
    public AdjustmentDto updateAdjustmentDto(Long id, AdjustmentDto dto) {
        Adjustment existing = getAdjustmentById(id);
        User user = currentUserService.getRequiredCurrentUser();

        int oldQty = existing.getQuantity() != null ? existing.getQuantity() : 0;
        int newQty = dto.getQuantity() != null ? dto.getQuantity() : oldQty;
        String newProductName = (dto.getProductName() != null && !dto.getProductName().isBlank())
                ? dto.getProductName().trim() : existing.getProductName();

        // Reverse old adjustment if product changed, or apply delta if same product
        if (existing.getProductName() != null && existing.getProductName().equalsIgnoreCase(newProductName)) {
            int delta = newQty - oldQty;
            if (delta != 0) {
                Optional<Product> prodOpt = productRepository.findByUser(user).stream()
                        .filter(p -> p.getName().equalsIgnoreCase(newProductName))
                        .findFirst();
                if (prodOpt.isPresent()) {
                    Product prod = prodOpt.get();
                    int currentQty = prod.getQuantity() != null ? prod.getQuantity() : 0;
                    int adjusted = currentQty + delta;
                    if (adjusted < 0) {
                        throw new BadRequestException("Adjustment update would result in negative stock. Available: " + currentQty);
                    }
                    prod.setQuantity(adjusted);
                    productRepository.save(prod);
                }
            }
        } else {
            if (existing.getProductName() != null && oldQty != 0) {
                productRepository.findByUser(user).stream()
                        .filter(p -> p.getName().equalsIgnoreCase(existing.getProductName()))
                        .findFirst()
                        .ifPresent(oldProd -> {
                            int reverted = (oldProd.getQuantity() != null ? oldProd.getQuantity() : 0) - oldQty;
                            if (reverted < 0) {
                                throw new BadRequestException("Cannot switch product: reverting old adjustment would cause negative stock.");
                            }
                            oldProd.setQuantity(reverted);
                            productRepository.save(oldProd);
                        });
            }
            if (newQty != 0) {
                productRepository.findByUser(user).stream()
                        .filter(p -> p.getName().equalsIgnoreCase(newProductName))
                        .findFirst()
                        .ifPresent(newProd -> {
                            int applied = (newProd.getQuantity() != null ? newProd.getQuantity() : 0) + newQty;
                            if (applied < 0) {
                                throw new BadRequestException("Adjustment update would result in negative stock.");
                            }
                            newProd.setQuantity(applied);
                            productRepository.save(newProd);
                        });
            }
        }

        if (dto.getAdjustmentNumber() != null && !dto.getAdjustmentNumber().isBlank()) {
            existing.setAdjustmentNumber(dto.getAdjustmentNumber().trim());
        }
        existing.setProductName(newProductName);
        if (dto.getSku() != null) existing.setSku(dto.getSku());
        if (dto.getWarehouse() != null && !dto.getWarehouse().isBlank()) existing.setWarehouse(dto.getWarehouse().trim());
        existing.setQuantity(newQty);
        if (dto.getReason() != null && !dto.getReason().isBlank()) existing.setReason(dto.getReason().trim());
        if (dto.getStatus() != null && !dto.getStatus().isBlank()) existing.setStatus(dto.getStatus().trim());
        if (dto.getAdjustmentDate() != null && !dto.getAdjustmentDate().isBlank()) existing.setAdjustmentDate(dto.getAdjustmentDate().trim());

        return toDto(adjustmentRepository.save(existing));
    }

    @Transactional
    public void deleteAdjustment(Long id) {
        Adjustment existing = getAdjustmentById(id);
        User user = currentUserService.getRequiredCurrentUser();
        int oldQty = existing.getQuantity() != null ? existing.getQuantity() : 0;

        if (existing.getProductName() != null && oldQty != 0) {
            productRepository.findByUser(user).stream()
                    .filter(p -> p.getName().equalsIgnoreCase(existing.getProductName()))
                    .findFirst()
                    .ifPresent(prod -> {
                        int currentQty = prod.getQuantity() != null ? prod.getQuantity() : 0;
                        int reverted = currentQty - oldQty;
                        if (reverted < 0) {
                            throw new BadRequestException("Cannot delete adjustment: reverting +" + oldQty + " would make stock negative (current: " + currentQty + ").");
                        }
                        prod.setQuantity(reverted);
                        productRepository.save(prod);
                    });
        }
        adjustmentRepository.delete(existing);
    }

    public AdjustmentDto toDto(Adjustment adj) {
        return AdjustmentDto.builder()
                .id(adj.getId())
                .adjustmentNumber(adj.getAdjustmentNumber())
                .productName(adj.getProductName())
                .sku(adj.getSku())
                .warehouse(adj.getWarehouse())
                .quantity(adj.getQuantity())
                .reason(adj.getReason())
                .status(adj.getStatus())
                .adjustmentDate(adj.getAdjustmentDate())
                .createdAt(adj.getCreatedAt())
                .build();
    }
}
