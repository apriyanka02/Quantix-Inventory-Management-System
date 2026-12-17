package com.quantix.inventory.service;

import com.quantix.inventory.dto.SupplierDto;
import com.quantix.inventory.entity.Supplier;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.SupplierRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SupplierService {

    private final SupplierRepository supplierRepository;
    private final CurrentUserService currentUserService;

    public List<Supplier> getAllSuppliers() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return supplierRepository.findByUser(user);
    }

    public List<SupplierDto> getAllSupplierDtos() {
        return getAllSuppliers().stream().map(this::toDto).toList();
    }

    public Supplier getSupplierById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier not found"));
        if (supplier.getUser() == null || !supplier.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this supplier");
        }
        return supplier;
    }

    public SupplierDto getSupplierDtoById(Long id) {
        return toDto(getSupplierById(id));
    }

    public Supplier createSupplier(Supplier supplier) {
        User user = currentUserService.getRequiredCurrentUser();
        if (supplierRepository.existsByNameIgnoreCaseAndUser(supplier.getName(), user)) {
            throw new BadRequestException("Supplier with name '" + supplier.getName() + "' already exists.");
        }
        supplier.setUser(user);
        return supplierRepository.save(supplier);
    }

    public SupplierDto createSupplierDto(SupplierDto dto) {
        Supplier supplier = Supplier.builder()
                .name(dto.getName())
                .contactPerson(dto.getContactPerson())
                .email(dto.getEmail())
                .phone(dto.getPhone())
                .category(dto.getCategory())
                .status(dto.getStatus())
                .totalOrders(dto.getTotalOrders())
                .totalSpent(dto.getTotalSpent())
                .build();
        return toDto(createSupplier(supplier));
    }

    public Supplier updateSupplier(Long id, Supplier updated) {
        Supplier existing = getSupplierById(id);
        existing.setName(updated.getName());
        if (updated.getContactPerson() != null) existing.setContactPerson(updated.getContactPerson());
        if (updated.getEmail() != null) existing.setEmail(updated.getEmail());
        if (updated.getPhone() != null) existing.setPhone(updated.getPhone());
        if (updated.getCategory() != null) existing.setCategory(updated.getCategory());
        if (updated.getStatus() != null) existing.setStatus(updated.getStatus());
        if (updated.getTotalOrders() != null) existing.setTotalOrders(updated.getTotalOrders());
        if (updated.getTotalSpent() != null) existing.setTotalSpent(updated.getTotalSpent());
        return supplierRepository.save(existing);
    }

    public SupplierDto updateSupplierDto(Long id, SupplierDto dto) {
        Supplier updated = Supplier.builder()
                .name(dto.getName())
                .contactPerson(dto.getContactPerson())
                .email(dto.getEmail())
                .phone(dto.getPhone())
                .category(dto.getCategory())
                .status(dto.getStatus())
                .totalOrders(dto.getTotalOrders())
                .totalSpent(dto.getTotalSpent())
                .build();
        return toDto(updateSupplier(id, updated));
    }

    public void deleteSupplier(Long id) {
        Supplier existing = getSupplierById(id);
        supplierRepository.delete(existing);
    }

    public SupplierDto toDto(Supplier s) {
        return SupplierDto.builder()
                .id(s.getId())
                .name(s.getName())
                .contactPerson(s.getContactPerson())
                .email(s.getEmail())
                .phone(s.getPhone())
                .category(s.getCategory())
                .status(s.getStatus())
                .totalOrders(s.getTotalOrders())
                .totalSpent(s.getTotalSpent())
                .createdAt(s.getCreatedAt())
                .build();
    }
}
