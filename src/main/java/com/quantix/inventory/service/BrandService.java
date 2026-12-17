package com.quantix.inventory.service;

import com.quantix.inventory.dto.BrandDto;
import com.quantix.inventory.entity.Brand;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.BrandRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BrandService {

    private final BrandRepository brandRepository;
    private final CurrentUserService currentUserService;

    public List<Brand> getAllBrands() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return brandRepository.findByUser(user);
    }

    public List<BrandDto> getAllBrandDtos() {
        return getAllBrands().stream().map(this::toDto).toList();
    }

    public Brand getBrandById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        Brand brand = brandRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Brand not found"));
        if (brand.getUser() == null || !brand.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this brand");
        }
        return brand;
    }

    public BrandDto getBrandDtoById(Long id) {
        return toDto(getBrandById(id));
    }

    public Brand createBrand(Brand brand) {
        User user = currentUserService.getRequiredCurrentUser();
        if (brandRepository.existsByNameIgnoreCaseAndUser(brand.getName(), user)) {
            throw new BadRequestException("Brand with name '" + brand.getName() + "' already exists.");
        }
        brand.setUser(user);
        return brandRepository.save(brand);
    }

    public BrandDto createBrandDto(BrandDto dto) {
        Brand brand = Brand.builder()
                .name(dto.getName())
                .status(dto.getStatus())
                .category(dto.getCategory())
                .icon(dto.getIcon())
                .color(dto.getColor())
                .bg(dto.getBg())
                .build();
        return toDto(createBrand(brand));
    }

    public Brand updateBrand(Long id, Brand updated) {
        Brand existing = getBrandById(id);
        existing.setName(updated.getName());
        if (updated.getStatus() != null) existing.setStatus(updated.getStatus());
        if (updated.getCategory() != null) existing.setCategory(updated.getCategory());
        if (updated.getIcon() != null) existing.setIcon(updated.getIcon());
        if (updated.getColor() != null) existing.setColor(updated.getColor());
        if (updated.getBg() != null) existing.setBg(updated.getBg());
        return brandRepository.save(existing);
    }

    public BrandDto updateBrandDto(Long id, BrandDto dto) {
        Brand updated = Brand.builder()
                .name(dto.getName())
                .status(dto.getStatus())
                .category(dto.getCategory())
                .icon(dto.getIcon())
                .color(dto.getColor())
                .bg(dto.getBg())
                .build();
        return toDto(updateBrand(id, updated));
    }

    public void deleteBrand(Long id) {
        Brand existing = getBrandById(id);
        brandRepository.delete(existing);
    }

    public BrandDto toDto(Brand brand) {
        return BrandDto.builder()
                .id(brand.getId())
                .name(brand.getName())
                .status(brand.getStatus())
                .category(brand.getCategory())
                .icon(brand.getIcon())
                .color(brand.getColor())
                .bg(brand.getBg())
                .createdAt(brand.getCreatedAt())
                .build();
    }
}
