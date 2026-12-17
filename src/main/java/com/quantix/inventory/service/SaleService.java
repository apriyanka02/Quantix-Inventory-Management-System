package com.quantix.inventory.service;

import com.quantix.inventory.dto.SaleTransactionDto;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.SaleTransaction;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.SaleRepository;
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
public class SaleService {

    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final StockMovementRepository stockMovementRepository;
    private final CurrentUserService currentUserService;

    public List<SaleTransaction> getAllSales() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return saleRepository.findByUser(user);
    }

    public List<SaleTransactionDto> getAllSaleDtos() {
        return getAllSales().stream().map(this::toDto).toList();
    }

    public SaleTransaction getSaleById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        SaleTransaction sale = saleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sale transaction not found"));
        if (sale.getUser() == null || !sale.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this sale record");
        }
        return sale;
    }

    public SaleTransactionDto getSaleDtoById(Long id) {
        return toDto(getSaleById(id));
    }

    @Transactional
    public SaleTransaction createSale(SaleTransaction sale) {
        User user = currentUserService.getRequiredCurrentUser();
        sale.setUser(user);

        if (sale.getSaleDate() == null || sale.getSaleDate().isEmpty()) {
            sale.setSaleDate(LocalDateTime.now().toLocalDate().toString());
        }

        if (sale.getProductName() != null && sale.getQuantity() != null && sale.getQuantity() > 0) {
            Optional<Product> prodOpt = productRepository.findByUser(user).stream()
                    .filter(p -> p.getName().equalsIgnoreCase(sale.getProductName()))
                    .findFirst();

            if (prodOpt.isPresent()) {
                Product prod = prodOpt.get();
                if (!ProductService.isActive(prod)) {
                    throw new BadRequestException("Product '" + prod.getName() + "' is Inactive and cannot be sold.");
                }
                int currentQty = prod.getQuantity() != null ? prod.getQuantity() : 0;
                if (currentQty < sale.getQuantity()) {
                    throw new BadRequestException(
                            "Insufficient stock for product '" + prod.getName() + "'. Available: " + currentQty + ", requested: " + sale.getQuantity());
                }

                int newQty = currentQty - sale.getQuantity();
                prod.setQuantity(newQty);
                productRepository.save(prod);

                StockMovement movement = StockMovement.builder()
                        .movementType("Stock Out")
                        .productName(prod.getName())
                        .sku(prod.getSku() != null ? prod.getSku() : "SKU-GEN")
                        .referenceNo("SALE-" + sale.getInvoiceNumber() + "-" + System.currentTimeMillis())
                        .warehouse(sale.getWarehouse() != null ? sale.getWarehouse() : "Main Warehouse")
                        .quantityIn(0)
                        .quantityOut(sale.getQuantity())
                        .balance(newQty)
                        .reason("Customer Sale (" + sale.getInvoiceNumber() + ")")
                        .performedBy(user.getName())
                        .user(user)
                        .movementDate(LocalDateTime.now())
                        .build();
                stockMovementRepository.save(movement);
            }
        }

        return saleRepository.save(sale);
    }

    @Transactional
    public SaleTransactionDto createSaleDto(SaleTransactionDto dto) {
        SaleTransaction entity = SaleTransaction.builder()
                .invoiceNumber(dto.getInvoiceNumber())
                .customerName(dto.getCustomerName())
                .saleDate(dto.getSaleDate())
                .totalAmount(dto.getTotalAmount() != null ? dto.getTotalAmount() : 0.0)
                .paymentStatus(dto.getPaymentStatus())
                .salesChannel(dto.getSalesChannel())
                .productName(dto.getProductName())
                .quantity(dto.getQuantity())
                .warehouse(dto.getWarehouse())
                .build();
        return toDto(createSale(entity));
    }

    @Transactional
    public SaleTransactionDto updateSaleDto(Long id, SaleTransactionDto dto) {
        SaleTransaction existing = getSaleById(id);
        User user = currentUserService.getRequiredCurrentUser();

        String oldProduct = existing.getProductName();
        int oldQty = existing.getQuantity() != null ? existing.getQuantity() : 0;
        String newProduct = dto.getProductName() != null ? dto.getProductName().trim() : oldProduct;
        int newQty = dto.getQuantity() != null ? Math.max(1, dto.getQuantity()) : oldQty;

        if (oldProduct != null && newProduct != null && oldProduct.equalsIgnoreCase(newProduct)) {
            int extraNeeded = newQty - oldQty;
            if (extraNeeded != 0) {
                productRepository.findByUser(user).stream()
                        .filter(p -> p.getName().equalsIgnoreCase(newProduct))
                        .findFirst()
                        .ifPresent(prod -> {
                            int current = prod.getQuantity() != null ? prod.getQuantity() : 0;
                            if (extraNeeded > 0) {
                                if (!ProductService.isActive(prod)) {
                                    throw new BadRequestException("Product '" + prod.getName() + "' is Inactive and cannot be sold.");
                                }
                                if (current < extraNeeded) {
                                    throw new BadRequestException("Insufficient stock for product '" + prod.getName() + "'. Available additional: " + current);
                                }
                            }
                            prod.setQuantity(Math.max(0, current - extraNeeded));
                            productRepository.save(prod);
                        });
            }
        } else {
            if (oldProduct != null && oldQty > 0) {
                productRepository.findByUser(user).stream()
                        .filter(p -> p.getName().equalsIgnoreCase(oldProduct))
                        .findFirst()
                        .ifPresent(oldP -> {
                            oldP.setQuantity((oldP.getQuantity() != null ? oldP.getQuantity() : 0) + oldQty);
                            productRepository.save(oldP);
                        });
            }
            if (newProduct != null && !newProduct.isBlank() && newQty > 0) {
                productRepository.findByUser(user).stream()
                        .filter(p -> p.getName().equalsIgnoreCase(newProduct))
                        .findFirst()
                        .ifPresent(newP -> {
                            if (!ProductService.isActive(newP)) {
                                throw new BadRequestException("Product '" + newP.getName() + "' is Inactive and cannot be sold.");
                            }
                            int avail = newP.getQuantity() != null ? newP.getQuantity() : 0;
                            if (avail < newQty) {
                                throw new BadRequestException("Insufficient stock for product '" + newP.getName() + "'. Available: " + avail + ", requested: " + newQty);
                            }
                            newP.setQuantity(avail - newQty);
                            productRepository.save(newP);
                        });
            }
        }

        if (dto.getInvoiceNumber() != null && !dto.getInvoiceNumber().isBlank()) existing.setInvoiceNumber(dto.getInvoiceNumber().trim());
        if (dto.getCustomerName() != null && !dto.getCustomerName().isBlank()) existing.setCustomerName(dto.getCustomerName().trim());
        if (dto.getSaleDate() != null && !dto.getSaleDate().isBlank()) existing.setSaleDate(dto.getSaleDate().trim());
        if (dto.getTotalAmount() != null) existing.setTotalAmount(dto.getTotalAmount());
        if (dto.getPaymentStatus() != null && !dto.getPaymentStatus().isBlank()) existing.setPaymentStatus(dto.getPaymentStatus().trim());
        if (dto.getSalesChannel() != null && !dto.getSalesChannel().isBlank()) existing.setSalesChannel(dto.getSalesChannel().trim());
        existing.setProductName(newProduct);
        existing.setQuantity(newQty);
        if (dto.getWarehouse() != null && !dto.getWarehouse().isBlank()) existing.setWarehouse(dto.getWarehouse().trim());

        return toDto(saleRepository.save(existing));
    }

    @Transactional
    public void deleteSale(Long id) {
        SaleTransaction sale = getSaleById(id);
        User user = currentUserService.getRequiredCurrentUser();
        if (sale.getProductName() != null && sale.getQuantity() != null && sale.getQuantity() > 0) {
            productRepository.findByUser(user).stream()
                    .filter(p -> p.getName().equalsIgnoreCase(sale.getProductName()))
                    .findFirst()
                    .ifPresent(prod -> {
                        prod.setQuantity((prod.getQuantity() != null ? prod.getQuantity() : 0) + sale.getQuantity());
                        productRepository.save(prod);
                    });
        }
        saleRepository.delete(sale);
    }

    public SaleTransactionDto toDto(SaleTransaction s) {
        return SaleTransactionDto.builder()
                .id(s.getId())
                .invoiceNumber(s.getInvoiceNumber())
                .customerName(s.getCustomerName())
                .saleDate(s.getSaleDate())
                .totalAmount(s.getTotalAmount())
                .paymentStatus(s.getPaymentStatus())
                .salesChannel(s.getSalesChannel())
                .productName(s.getProductName())
                .quantity(s.getQuantity())
                .warehouse(s.getWarehouse())
                .createdAt(s.getCreatedAt())
                .build();
    }
}
