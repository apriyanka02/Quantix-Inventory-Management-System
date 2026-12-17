package com.quantix.inventory.service;

import com.quantix.inventory.dto.WarehouseRequest;
import com.quantix.inventory.dto.WarehouseResponse;
import com.quantix.inventory.dto.WarehouseStatsDto;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.entity.Warehouse;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.WarehouseRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WarehouseService {

    private final WarehouseRepository warehouseRepository;
    private final CurrentUserService currentUserService;

    public List<WarehouseResponse> getAllWarehouses() {
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser == null) {
            return Collections.emptyList();
        }
        List<Warehouse> warehouses = warehouseRepository.findByUser(currentUser);
        return warehouses.stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public WarehouseStatsDto getWarehouseStats() {
        User currentUser = currentUserService.getCurrentUser();
        List<Warehouse> warehouses = (currentUser != null)
                ? warehouseRepository.findByUser(currentUser)
                : Collections.emptyList();

        long totalWarehouses = warehouses.size();
        long totalCapacity = warehouses.stream().mapToLong(Warehouse::getCapacity).sum();
        long utilizedCapacity = warehouses.stream().mapToLong(Warehouse::getUsed).sum();
        long availableCapacity = totalCapacity - utilizedCapacity;

        double utilizationPercentage = totalCapacity > 0 ? ((double) utilizedCapacity / totalCapacity) * 100 : 0.0;
        double availablePercentage = totalCapacity > 0 ? ((double) availableCapacity / totalCapacity) * 100 : 0.0;

        return WarehouseStatsDto.builder()
                .totalWarehouses(totalWarehouses)
                .totalCapacity(totalCapacity)
                .utilizedCapacity(utilizedCapacity)
                .availableCapacity(availableCapacity)
                .utilizationPercentage(Math.round(utilizationPercentage * 10.0) / 10.0)
                .availablePercentage(Math.round(availablePercentage * 10.0) / 10.0)
                .build();
    }

    public WarehouseResponse getWarehouseById(Long id) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));

        if (warehouse.getUser() == null || !warehouse.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this warehouse");
        }

        return mapToResponse(warehouse);
    }

    public WarehouseResponse createWarehouse(WarehouseRequest request) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        String code = request.getCode() != null ? request.getCode().trim() : "";
        if (!code.isEmpty() && warehouseRepository.existsByCodeIgnoreCaseAndUser(code, currentUser)) {
            throw new BadRequestException("Warehouse with code '" + code + "' already exists in your workspace.");
        }
        Warehouse warehouse = Warehouse.builder()
                .name(request.getName())
                .code(code.isEmpty() ? request.getCode() : code)
                .location(request.getLocation())
                .capacity(request.getCapacity())
                .used(request.getUsed())
                .status(request.getStatus())
                .manager(request.getManager())
                .user(currentUser)
                .build();

        Warehouse savedWarehouse = warehouseRepository.save(warehouse);
        return mapToResponse(savedWarehouse);
    }

    public WarehouseResponse updateWarehouse(Long id, WarehouseRequest request) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));

        if (warehouse.getUser() == null || !warehouse.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this warehouse");
        }

        String code = request.getCode() != null ? request.getCode().trim() : "";
        if (!code.isEmpty() && warehouseRepository.existsByCodeIgnoreCaseAndUserAndIdNot(code, currentUser, id)) {
            throw new BadRequestException("Warehouse with code '" + code + "' already exists in your workspace.");
        }

        warehouse.setName(request.getName());
        warehouse.setCode(code.isEmpty() ? request.getCode() : code);
        warehouse.setLocation(request.getLocation());
        warehouse.setCapacity(request.getCapacity());
        warehouse.setUsed(request.getUsed());
        warehouse.setStatus(request.getStatus());
        warehouse.setManager(request.getManager());

        Warehouse updatedWarehouse = warehouseRepository.save(warehouse);
        return mapToResponse(updatedWarehouse);
    }

    public void deleteWarehouse(Long id) {
        User currentUser = currentUserService.getRequiredCurrentUser();
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse not found"));

        if (warehouse.getUser() == null || !warehouse.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("Access denied: You do not own this warehouse");
        }

        warehouseRepository.delete(warehouse);
    }

    private WarehouseResponse mapToResponse(Warehouse warehouse) {
        return WarehouseResponse.builder()
                .id(warehouse.getId())
                .name(warehouse.getName())
                .code(warehouse.getCode())
                .location(warehouse.getLocation())
                .capacity(warehouse.getCapacity())
                .used(warehouse.getUsed())
                .status(warehouse.getStatus())
                .manager(warehouse.getManager())
                .build();
    }
}
