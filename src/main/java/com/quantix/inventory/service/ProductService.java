package com.quantix.inventory.service;

import com.quantix.inventory.dto.ProductRequest;
import com.quantix.inventory.dto.ProductResponse;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.CategoryRepository;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final CurrentUserService currentUserService;

    public List<ProductResponse> getAllProducts() {
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser == null) {
            return Collections.emptyList();
        }
        List<Product> products = productRepository.findByUser(currentUser);
        return products.stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public ProductResponse getProductById(Long id) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        if (product.getUser() == null || !product.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this product");
        }

        return mapToResponse(product);
    }

    public ProductResponse createProduct(ProductRequest request) {
        User currentUser = currentUserService.getRequiredCurrentUser();

        if (request.getSku() != null && !request.getSku().trim().isEmpty()) {
            boolean skuExists = productRepository.findByUser(currentUser).stream()
                    .anyMatch(p -> p.getSku() != null && p.getSku().equalsIgnoreCase(request.getSku().trim()));
            if (skuExists) {
                throw new BadRequestException("A product with SKU '" + request.getSku() + "' already exists in your inventory.");
            }
        }

        Product product = Product.builder()
                .name(request.getName())
                .sku(request.getSku())
                .category(request.getCategory())
                .buyPrice(request.getBuyPrice())
                .sellPrice(request.getSellPrice())
                .quantity(request.getQuantity())
                .threshold(request.getThreshold())
                .description(request.getDescription())
                .image(request.getImage())
                .lifecycleStatus(normalizeLifecycleStatus(request.getLifecycleStatus(), "Active"))
                .warehouse(request.getWarehouse() != null && !request.getWarehouse().isBlank() ? request.getWarehouse().trim() : "Main Warehouse")
                .reserved(request.getReserved() != null ? Math.max(0, request.getReserved()) : 0)
                .damaged(request.getDamaged() != null ? Math.max(0, request.getDamaged()) : 0)
                .user(currentUser)
                .build();
        
        Product savedProduct = productRepository.save(product);
        return mapToResponse(savedProduct);
    }

    public ProductResponse updateProduct(Long id, ProductRequest request) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        if (product.getUser() == null || !product.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this product");
        }

        if (request.getSku() != null && !request.getSku().trim().isEmpty()) {
            boolean skuExists = productRepository.findByUser(currentUser).stream()
                    .anyMatch(p -> !p.getId().equals(id) && p.getSku() != null && p.getSku().equalsIgnoreCase(request.getSku().trim()));
            if (skuExists) {
                throw new BadRequestException("A product with SKU '" + request.getSku() + "' already exists in your inventory.");
            }
        }
        
        if (request.getName() != null) product.setName(request.getName());
        if (request.getSku() != null) product.setSku(request.getSku());
        if (request.getCategory() != null) product.setCategory(request.getCategory());
        if (request.getBuyPrice() != null) product.setBuyPrice(request.getBuyPrice());
        if (request.getSellPrice() != null) product.setSellPrice(request.getSellPrice());
        if (request.getQuantity() != null) product.setQuantity(request.getQuantity());
        if (request.getThreshold() != null) product.setThreshold(request.getThreshold());
        if (request.getDescription() != null) product.setDescription(request.getDescription());
        if (request.getImage() != null) product.setImage(request.getImage());
        if (request.getWarehouse() != null && !request.getWarehouse().isBlank()) {
            product.setWarehouse(request.getWarehouse().trim());
        }
        if (request.getReserved() != null) {
            product.setReserved(Math.max(0, request.getReserved()));
        }
        if (request.getDamaged() != null) {
            product.setDamaged(Math.max(0, request.getDamaged()));
        }
        if (request.getLifecycleStatus() != null && !request.getLifecycleStatus().isBlank()) {
            product.setLifecycleStatus(normalizeLifecycleStatus(request.getLifecycleStatus(), resolveLifecycleStatus(product)));
        } else if (product.getLifecycleStatus() == null || product.getLifecycleStatus().isBlank()) {
            product.setLifecycleStatus("Active");
        }
        
        Product updatedProduct = productRepository.save(product);
        return mapToResponse(updatedProduct);
    }

    public void deleteProduct(Long id) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        if (product.getUser() == null || !product.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this product");
        }

        productRepository.delete(product);
    }

    public Map<String, Object> getProductStats() {
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser == null) {
            return Map.of(
                    "totalProducts", 0L,
                    "totalCategories", 0L,
                    "activeProducts", 0L,
                    "inactiveProducts", 0L,
                    "lowStock", 0L,
                    "outOfStock", 0L
            );
        }

        List<Product> products = productRepository.findByUser(currentUser);
        long total = products.size();
        long active = products.stream().filter(ProductService::isActive).count();
        long inactive = total - active;
        long lowStock = products.stream()
                .filter(ProductService::isActive)
                .filter(p -> "Low Stock".equals(resolveAvailabilityStatus(p)))
                .count();
        long outOfStock = products.stream()
                .filter(ProductService::isActive)
                .filter(p -> "Out of Stock".equals(resolveAvailabilityStatus(p)))
                .count();
        long totalCategories = categoryRepository.findByUser(currentUser).size();
        if (totalCategories == 0 && !products.isEmpty()) {
            totalCategories = products.stream()
                    .map(Product::getCategory)
                    .filter(c -> c != null && !c.isBlank())
                    .map(String::trim)
                    .distinct()
                    .count();
        }
        return Map.of(
                "totalProducts", total,
                "totalCategories", totalCategories,
                "activeProducts", active,
                "inactiveProducts", inactive,
                "lowStock", lowStock,
                "outOfStock", outOfStock
        );
    }

    public static String normalizeLifecycleStatus(String requested, String fallback) {
        if (requested == null || requested.isBlank()) {
            return fallback;
        }
        String trimmed = requested.trim();
        if ("Inactive".equalsIgnoreCase(trimmed)) {
            return "Inactive";
        }
        if ("Active".equalsIgnoreCase(trimmed)) {
            return "Active";
        }
        return fallback;
    }

    public static String resolveLifecycleStatus(Product product) {
        if (product == null || product.getLifecycleStatus() == null || product.getLifecycleStatus().isBlank()) {
            return "Active";
        }
        return "Inactive".equalsIgnoreCase(product.getLifecycleStatus().trim()) ? "Inactive" : "Active";
    }

    public static boolean isActive(Product product) {
        return "Active".equals(resolveLifecycleStatus(product));
    }

    public static String resolveAvailabilityStatus(Product product) {
        int qty = (product != null && product.getQuantity() != null) ? product.getQuantity() : 0;
        int threshold = (product != null && product.getThreshold() != null) ? product.getThreshold() : 0;
        if (qty <= 0) {
            return "Out of Stock";
        }
        if (qty <= threshold) {
            return "Low Stock";
        }
        return "In Stock";
    }

    private ProductResponse mapToResponse(Product product) {
        String lifecycle = resolveLifecycleStatus(product);
        String availability = resolveAvailabilityStatus(product);

        return ProductResponse.builder()
                .id(product.getId())
                .name(product.getName())
                .sku(product.getSku())
                .category(product.getCategory())
                .buyPrice(product.getBuyPrice())
                .sellPrice(product.getSellPrice())
                .quantity(product.getQuantity())
                .threshold(product.getThreshold())
                .description(product.getDescription())
                .image(product.getImage())
                .lifecycleStatus(lifecycle)
                .availabilityStatus(availability)
                .status(availability)
                .warehouse(product.getWarehouse() != null && !product.getWarehouse().isBlank() ? product.getWarehouse() : "Main Warehouse")
                .reserved(product.getReserved() != null ? product.getReserved() : 0)
                .damaged(product.getDamaged() != null ? product.getDamaged() : 0)
                .createdAt(product.getCreatedAt())
                .build();
    }
}
