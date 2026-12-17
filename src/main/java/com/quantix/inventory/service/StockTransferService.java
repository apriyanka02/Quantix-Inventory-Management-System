package com.quantix.inventory.service;

import com.quantix.inventory.dto.StockTransferDto;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.StockTransfer;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.entity.Warehouse;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.repository.StockTransferRepository;
import com.quantix.inventory.repository.WarehouseRepository;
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
public class StockTransferService {

    private final StockTransferRepository stockTransferRepository;
    private final ProductRepository productRepository;
    private final WarehouseRepository warehouseRepository;
    private final StockMovementRepository stockMovementRepository;
    private final CurrentUserService currentUserService;

    public List<StockTransfer> getAllTransfers() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return stockTransferRepository.findByUser(user);
    }

    public List<StockTransferDto> getAllTransferDtos() {
        return getAllTransfers().stream().map(this::toDto).toList();
    }

    public StockTransfer getTransferById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        StockTransfer transfer = stockTransferRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Stock transfer not found"));
        if (transfer.getUser() == null || !transfer.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this stock transfer");
        }
        return transfer;
    }

    public StockTransferDto getTransferDtoById(Long id) {
        return toDto(getTransferById(id));
    }

    @Transactional
    public StockTransfer createTransfer(StockTransfer transfer) {
        User user = currentUserService.getRequiredCurrentUser();
        transfer.setUser(user);

        if (transfer.getTransferNumber() != null && stockTransferRepository.existsByTransferNumberAndUser(transfer.getTransferNumber(), user)) {
            throw new BadRequestException("Duplicate transfer: '" + transfer.getTransferNumber() + "' has already been processed.");
        }

        if (transfer.getQuantity() == null || transfer.getQuantity() <= 0) {
            throw new BadRequestException("Transfer quantity must be greater than zero.");
        }

        if (transfer.getSourceWarehouse() != null && transfer.getSourceWarehouse().equalsIgnoreCase(transfer.getDestinationWarehouse())) {
            throw new BadRequestException("Source and destination warehouses cannot be the same.");
        }

        if (transfer.getTransferDate() == null || transfer.getTransferDate().isEmpty()) {
            transfer.setTransferDate(LocalDateTime.now().toLocalDate().toString());
        }

        Optional<Product> prodOpt = productRepository.findByUser(user).stream()
                .filter(p -> p.getName().equalsIgnoreCase(transfer.getProductName()))
                .findFirst();

        int balance = 0;
        String sku = transfer.getSku() != null ? transfer.getSku() : "SKU-TRF";
        if (prodOpt.isPresent()) {
            Product prod = prodOpt.get();
            int currentQty = prod.getQuantity() != null ? prod.getQuantity() : 0;
            if (currentQty < transfer.getQuantity()) {
                throw new BadRequestException(
                        "Insufficient stock for transfer. Available: " + currentQty + ", requested: " + transfer.getQuantity());
            }
            balance = currentQty;
            if (prod.getSku() != null) sku = prod.getSku();
        }

        List<Warehouse> warehouses = warehouseRepository.findByUser(user);
        Optional<Warehouse> srcWh = warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(transfer.getSourceWarehouse())).findFirst();
        Optional<Warehouse> dstWh = warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(transfer.getDestinationWarehouse())).findFirst();

        if (srcWh.isPresent()) {
            Warehouse src = srcWh.get();
            int srcUsed = src.getUsed() != null ? src.getUsed() : 0;
            if (srcUsed < transfer.getQuantity()) {
                throw new BadRequestException(
                        "Insufficient stock in source warehouse '" + src.getName() + "'. Available: " + srcUsed + ", requested: " + transfer.getQuantity());
            }
            src.setUsed(srcUsed - transfer.getQuantity());
            warehouseRepository.save(src);
        }
        if (dstWh.isPresent()) {
            Warehouse dst = dstWh.get();
            int dstUsed = dst.getUsed() != null ? dst.getUsed() : 0;
            dst.setUsed(dstUsed + transfer.getQuantity());
            warehouseRepository.save(dst);
        }

        StockMovement movement = StockMovement.builder()
                .movementType("Transfer")
                .productName(transfer.getProductName())
                .sku(sku)
                .referenceNo("TRF-" + transfer.getTransferNumber() + "-" + System.currentTimeMillis())
                .warehouse(transfer.getSourceWarehouse() + " -> " + transfer.getDestinationWarehouse())
                .quantityIn(0)
                .quantityOut(transfer.getQuantity())
                .balance(balance)
                .reason("Warehouse Transfer (" + transfer.getTransferNumber() + ")")
                .performedBy(user.getName())
                .user(user)
                .movementDate(LocalDateTime.now())
                .build();
        stockMovementRepository.save(movement);

        return stockTransferRepository.save(transfer);
    }

    @Transactional
    public StockTransferDto createTransferDto(StockTransferDto dto) {
        StockTransfer entity = StockTransfer.builder()
                .transferNumber(dto.getTransferNumber())
                .sourceWarehouse(dto.getSourceWarehouse())
                .destinationWarehouse(dto.getDestinationWarehouse())
                .productName(dto.getProductName())
                .sku(dto.getSku())
                .quantity(dto.getQuantity())
                .status(dto.getStatus() != null ? dto.getStatus() : "Completed")
                .transferDate(dto.getTransferDate())
                .build();
        return toDto(createTransfer(entity));
    }

    @Transactional
    public StockTransferDto updateTransferDto(Long id, StockTransferDto dto) {
        StockTransfer existing = getTransferById(id);
        User user = currentUserService.getRequiredCurrentUser();

        String newNumber = (dto.getTransferNumber() != null && !dto.getTransferNumber().isBlank())
                ? dto.getTransferNumber().trim() : existing.getTransferNumber();
        if (!newNumber.equalsIgnoreCase(existing.getTransferNumber())
                && stockTransferRepository.existsByTransferNumberAndUser(newNumber, user)) {
            throw new BadRequestException("Duplicate transfer: '" + newNumber + "' already exists.");
        }

        int newQty = dto.getQuantity() != null ? dto.getQuantity() : existing.getQuantity();
        if (newQty <= 0) {
            throw new BadRequestException("Transfer quantity must be greater than zero.");
        }

        String newSrc = (dto.getSourceWarehouse() != null && !dto.getSourceWarehouse().isBlank())
                ? dto.getSourceWarehouse().trim() : existing.getSourceWarehouse();
        String newDst = (dto.getDestinationWarehouse() != null && !dto.getDestinationWarehouse().isBlank())
                ? dto.getDestinationWarehouse().trim() : existing.getDestinationWarehouse();
        if (newSrc.equalsIgnoreCase(newDst)) {
            throw new BadRequestException("Source and destination warehouses cannot be the same.");
        }

        String newProdName = (dto.getProductName() != null && !dto.getProductName().isBlank())
                ? dto.getProductName().trim() : existing.getProductName();

        productRepository.findByUser(user).stream()
                .filter(p -> p.getName().equalsIgnoreCase(newProdName))
                .findFirst()
                .ifPresent(prod -> {
                    int avail = prod.getQuantity() != null ? prod.getQuantity() : 0;
                    if (avail < newQty) {
                        throw new BadRequestException("Insufficient stock for transfer. Available: " + avail + ", requested: " + newQty);
                    }
                });

        List<Warehouse> warehouses = warehouseRepository.findByUser(user);
        int oldQty = existing.getQuantity() != null ? existing.getQuantity() : 0;

        // Revert old warehouse capacity effect
        warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(existing.getSourceWarehouse())).findFirst()
                .ifPresent(w -> {
                    w.setUsed((w.getUsed() != null ? w.getUsed() : 0) + oldQty);
                    warehouseRepository.save(w);
                });
        warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(existing.getDestinationWarehouse())).findFirst()
                .ifPresent(w -> {
                    w.setUsed(Math.max(0, (w.getUsed() != null ? w.getUsed() : 0) - oldQty));
                    warehouseRepository.save(w);
                });

        // Apply new warehouse capacity effect
        Optional<Warehouse> newSrcWh = warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(newSrc)).findFirst();
        if (newSrcWh.isPresent()) {
            Warehouse src = newSrcWh.get();
            int srcUsed = src.getUsed() != null ? src.getUsed() : 0;
            if (srcUsed < newQty) {
                throw new BadRequestException("Insufficient stock in source warehouse '" + src.getName() + "'. Available: " + srcUsed + ", requested: " + newQty);
            }
            src.setUsed(srcUsed - newQty);
            warehouseRepository.save(src);
        }
        warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(newDst)).findFirst()
                .ifPresent(dst -> {
                    dst.setUsed((dst.getUsed() != null ? dst.getUsed() : 0) + newQty);
                    warehouseRepository.save(dst);
                });

        existing.setTransferNumber(newNumber);
        existing.setSourceWarehouse(newSrc);
        existing.setDestinationWarehouse(newDst);
        existing.setProductName(newProdName);
        if (dto.getSku() != null) existing.setSku(dto.getSku());
        existing.setQuantity(newQty);
        if (dto.getStatus() != null && !dto.getStatus().isBlank()) existing.setStatus(dto.getStatus().trim());
        if (dto.getTransferDate() != null && !dto.getTransferDate().isBlank()) existing.setTransferDate(dto.getTransferDate().trim());

        return toDto(stockTransferRepository.save(existing));
    }

    @Transactional
    public void deleteTransfer(Long id) {
        StockTransfer existing = getTransferById(id);
        User user = currentUserService.getRequiredCurrentUser();
        int oldQty = existing.getQuantity() != null ? existing.getQuantity() : 0;
        List<Warehouse> warehouses = warehouseRepository.findByUser(user);

        warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(existing.getSourceWarehouse())).findFirst()
                .ifPresent(w -> {
                    w.setUsed((w.getUsed() != null ? w.getUsed() : 0) + oldQty);
                    warehouseRepository.save(w);
                });
        warehouses.stream().filter(w -> w.getName().equalsIgnoreCase(existing.getDestinationWarehouse())).findFirst()
                .ifPresent(w -> {
                    w.setUsed(Math.max(0, (w.getUsed() != null ? w.getUsed() : 0) - oldQty));
                    warehouseRepository.save(w);
                });

        stockTransferRepository.delete(existing);
    }

    public StockTransferDto toDto(StockTransfer t) {
        return StockTransferDto.builder()
                .id(t.getId())
                .transferNumber(t.getTransferNumber())
                .sourceWarehouse(t.getSourceWarehouse())
                .destinationWarehouse(t.getDestinationWarehouse())
                .productName(t.getProductName())
                .sku(t.getSku())
                .quantity(t.getQuantity())
                .status(t.getStatus())
                .transferDate(t.getTransferDate())
                .createdAt(t.getCreatedAt())
                .build();
    }
}
