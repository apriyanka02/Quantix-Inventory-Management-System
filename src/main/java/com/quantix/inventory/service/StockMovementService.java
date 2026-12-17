package com.quantix.inventory.service;

import com.quantix.inventory.dto.StockMovementDto;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class StockMovementService {

    private final StockMovementRepository repository;
    private final ProductRepository productRepository;
    private final CurrentUserService currentUserService;

    @Transactional
    public StockMovement recordMovement(StockMovement movement) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        movement.setUser(currentUser);
        if (movement.getMovementDate() == null) {
            movement.setMovementDate(LocalDateTime.now());
        }
        if (movement.getReferenceNo() == null || movement.getReferenceNo().isEmpty()) {
            movement.setReferenceNo("REF-" + System.currentTimeMillis());
        } else {
            String refTrimmed = movement.getReferenceNo().trim();
            if (repository.existsByReferenceNoIgnoreCaseAndUser(refTrimmed, currentUser)) {
                throw new BadRequestException("Stock movement with reference number '" + refTrimmed + "' already exists in your workspace.");
            }
            movement.setReferenceNo(refTrimmed);
        }
        if (movement.getPerformedBy() == null || movement.getPerformedBy().isEmpty()) {
            movement.setPerformedBy(currentUser.getName());
        }
        if (movement.getSku() == null || movement.getSku().isBlank()) {
            movement.setSku("SKU-GEN");
        }
        if (movement.getWarehouse() == null || movement.getWarehouse().isBlank()) {
            movement.setWarehouse("Main Warehouse");
        }
        if (movement.getBalance() == null) {
            movement.setBalance(0);
        }

        if (movement.getProductName() != null || movement.getSku() != null) {
            Optional<Product> prodOpt = productRepository.findByUser(currentUser).stream()
                    .filter(p -> (movement.getSku() != null && movement.getSku().equalsIgnoreCase(p.getSku())) ||
                            (movement.getProductName() != null && movement.getProductName().equalsIgnoreCase(p.getName())))
                    .findFirst();

            if (prodOpt.isPresent()) {
                Product product = prodOpt.get();
                if (product.getSku() != null) {
                    movement.setSku(product.getSku());
                }
                int currentQty = product.getQuantity() != null ? product.getQuantity() : 0;

                if ("Stock Out".equalsIgnoreCase(movement.getMovementType())) {
                    int qtyOut = movement.getQuantityOut() != null ? movement.getQuantityOut() : 0;
                    if (currentQty < qtyOut) {
                        throw new BadRequestException(
                                "Insufficient stock. Available: " + currentQty + ", requested: " + qtyOut);
                    }
                    int newQty = currentQty - qtyOut;
                    product.setQuantity(newQty);
                    productRepository.save(product);
                    movement.setBalance(newQty);
                } else if ("Stock In".equalsIgnoreCase(movement.getMovementType())) {
                    int qtyIn = movement.getQuantityIn() != null ? movement.getQuantityIn() : 0;
                    int newQty = currentQty + qtyIn;
                    product.setQuantity(newQty);
                    productRepository.save(product);
                    movement.setBalance(newQty);
                }
            }
        }

        return repository.save(movement);
    }

    @Transactional
    public StockMovementDto recordMovementDto(StockMovementDto dto) {
        StockMovement movement = StockMovement.builder()
                .movementType(dto.getMovementType())
                .productName(dto.getProductName())
                .sku(dto.getSku())
                .referenceNo(dto.getReferenceNo())
                .warehouse(dto.getWarehouse())
                .quantityIn(dto.getQuantityIn())
                .quantityOut(dto.getQuantityOut())
                .balance(dto.getBalance())
                .reason(dto.getReason())
                .performedBy(dto.getPerformedBy())
                .movementDate(dto.getMovementDate())
                .build();
        return toDto(recordMovement(movement));
    }

    private int signedEffect(String type, Integer qtyIn, Integer qtyOut) {
        int inVal = qtyIn != null ? Math.max(0, qtyIn) : 0;
        int outVal = qtyOut != null ? Math.max(0, qtyOut) : 0;
        if ("Stock Out".equalsIgnoreCase(type)) return -outVal;
        if ("Stock In".equalsIgnoreCase(type)) return inVal;
        return inVal - outVal;
    }

    @Transactional
    public StockMovement updateMovement(Long id, StockMovement updated) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        StockMovement existing = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Stock movement not found"));
        if (existing.getUser() == null || !existing.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this stock movement");
        }

        String newType = (updated.getMovementType() != null && !updated.getMovementType().isBlank())
                ? updated.getMovementType().trim() : existing.getMovementType();
        String newProdName = (updated.getProductName() != null && !updated.getProductName().isBlank())
                ? updated.getProductName().trim() : existing.getProductName();
        String newSku = (updated.getSku() != null && !updated.getSku().isBlank())
                ? updated.getSku().trim() : existing.getSku();
        String newWarehouse = (updated.getWarehouse() != null && !updated.getWarehouse().isBlank())
                ? updated.getWarehouse().trim() : existing.getWarehouse();
        Integer newQtyIn = updated.getQuantityIn() != null ? Math.max(0, updated.getQuantityIn()) : (existing.getQuantityIn() != null ? existing.getQuantityIn() : 0);
        Integer newQtyOut = updated.getQuantityOut() != null ? Math.max(0, updated.getQuantityOut()) : (existing.getQuantityOut() != null ? existing.getQuantityOut() : 0);
        String newReason = updated.getReason() != null ? updated.getReason() : existing.getReason();

        int oldEffect = signedEffect(existing.getMovementType(), existing.getQuantityIn(), existing.getQuantityOut());
        int newEffect = signedEffect(newType, newQtyIn, newQtyOut);
        int delta = newEffect - oldEffect;

        Optional<Product> prodOpt = productRepository.findByUser(currentUser).stream()
                .filter(p -> (newSku != null && p.getSku() != null && newSku.equalsIgnoreCase(p.getSku())) ||
                        (newProdName != null && p.getName() != null && newProdName.equalsIgnoreCase(p.getName())))
                .findFirst();

        if (prodOpt.isPresent()) {
            Product product = prodOpt.get();
            int currentQty = product.getQuantity() != null ? product.getQuantity() : 0;
            if (delta != 0) {
                int adjusted = currentQty + delta;
                if (adjusted < 0) {
                    throw new BadRequestException("Insufficient stock for this adjustment. Current available: " + currentQty);
                }
                product.setQuantity(adjusted);
                productRepository.save(product);
                existing.setBalance(adjusted);
            }
        } else if (delta != 0) {
            int newBal = Math.max(0, (existing.getBalance() != null ? existing.getBalance() : 0) + delta);
            existing.setBalance(newBal);
        }

        existing.setMovementType(newType);
        existing.setProductName(newProdName);
        existing.setSku(newSku);
        existing.setWarehouse(newWarehouse);
        existing.setQuantityIn(newQtyIn);
        existing.setQuantityOut(newQtyOut);
        existing.setReason(newReason);
        if (updated.getReferenceNo() != null && !updated.getReferenceNo().isBlank()) {
            String refTrimmed = updated.getReferenceNo().trim();
            if (repository.existsByReferenceNoIgnoreCaseAndUserAndIdNot(refTrimmed, currentUser, id)) {
                throw new BadRequestException("Stock movement with reference number '" + refTrimmed + "' already exists in your workspace.");
            }
            existing.setReferenceNo(refTrimmed);
        }
        return repository.save(existing);
    }

    @Transactional
    public StockMovementDto updateMovementDto(Long id, StockMovementDto dto) {
        StockMovement updated = StockMovement.builder()
                .movementType(dto.getMovementType())
                .productName(dto.getProductName())
                .sku(dto.getSku())
                .referenceNo(dto.getReferenceNo())
                .warehouse(dto.getWarehouse())
                .quantityIn(dto.getQuantityIn())
                .quantityOut(dto.getQuantityOut())
                .reason(dto.getReason())
                .build();
        return toDto(updateMovement(id, updated));
    }

    public Page<StockMovement> getMovements(String search, String type, String warehouse, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("movementDate").descending());
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser == null) {
            return Page.empty(pageable);
        }
        return repository.findByUserAndFilters(currentUser, search, type, warehouse, pageable);
    }

    public Page<StockMovementDto> getMovementDtos(String search, String type, String warehouse, int page, int size) {
        return getMovements(search, type, warehouse, page, size).map(this::toDto);
    }

    public Map<String, Object> getAnalytics(String search, String type, String warehouse) {
        User currentUser = currentUserService.getCurrentUser();
        List<StockMovement> all = (currentUser == null)
                ? Collections.emptyList()
                : repository.findListByUserAndFilters(currentUser, search, type, warehouse);

        int totalIn = 0;
        int totalOut = 0;
        int totalTransfer = 0;
        int totalAdjust = 0;

        for (StockMovement sm : all) {
            if (sm.getMovementType() == null) continue;
            switch (sm.getMovementType()) {
                case "Stock In" -> totalIn++;
                case "Stock Out" -> totalOut++;
                case "Transfer" -> totalTransfer++;
                case "Adjustment" -> totalAdjust++;
            }
        }

        Map<String, Object> typeSummary = new HashMap<>();
        typeSummary.put("Stock In", totalIn);
        typeSummary.put("Stock Out", totalOut);
        typeSummary.put("Transfer", totalTransfer);
        typeSummary.put("Adjustment", totalAdjust);
        typeSummary.put("Total", all.size());

        Map<String, Object> response = new HashMap<>();
        response.put("typeSummary", typeSummary);
        return response;
    }

    public StockMovementDto toDto(StockMovement sm) {
        return StockMovementDto.builder()
                .id(sm.getId())
                .movementType(sm.getMovementType())
                .productName(sm.getProductName())
                .sku(sm.getSku())
                .referenceNo(sm.getReferenceNo())
                .warehouse(sm.getWarehouse())
                .quantityIn(sm.getQuantityIn())
                .quantityOut(sm.getQuantityOut())
                .balance(sm.getBalance())
                .reason(sm.getReason())
                .performedBy(sm.getPerformedBy())
                .movementDate(sm.getMovementDate())
                .build();
    }
}
