package com.quantix.inventory.service;

import com.quantix.inventory.dto.CategoryDto;
import com.quantix.inventory.entity.Category;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.exception.ForbiddenException;
import com.quantix.inventory.exception.ResourceNotFoundException;
import com.quantix.inventory.repository.CategoryRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final CurrentUserService currentUserService;

    public List<Category> getAllCategories() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Collections.emptyList();
        }
        return categoryRepository.findByUser(user);
    }

    public List<CategoryDto> getAllCategoryDtos() {
        return getAllCategories().stream().map(this::toDto).toList();
    }

    public Category getCategoryById(Long id) {
        User user = currentUserService.getRequiredCurrentUser();
        Category cat = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));
        if (cat.getUser() == null || !cat.getUser().getId().equals(user.getId())) {
            throw new ForbiddenException("Access denied: You do not own this category");
        }
        return cat;
    }

    public CategoryDto getCategoryDtoById(Long id) {
        return toDto(getCategoryById(id));
    }

    public Category createCategory(Category category) {
        User user = currentUserService.getRequiredCurrentUser();
        if (categoryRepository.existsByNameIgnoreCaseAndUser(category.getName(), user)) {
            throw new BadRequestException("Category with name '" + category.getName() + "' already exists.");
        }
        category.setUser(user);
        return categoryRepository.save(category);
    }

    public CategoryDto createCategoryDto(CategoryDto dto) {
        Category cat = Category.builder()
                .name(dto.getName())
                .status(dto.getStatus())
                .icon(dto.getIcon())
                .color(dto.getColor())
                .bg(dto.getBg())
                .build();
        return toDto(createCategory(cat));
    }

    public Category updateCategory(Long id, Category updated) {
        Category existing = getCategoryById(id);
        existing.setName(updated.getName());
        if (updated.getStatus() != null) existing.setStatus(updated.getStatus());
        if (updated.getIcon() != null) existing.setIcon(updated.getIcon());
        if (updated.getColor() != null) existing.setColor(updated.getColor());
        if (updated.getBg() != null) existing.setBg(updated.getBg());
        return categoryRepository.save(existing);
    }

    public CategoryDto updateCategoryDto(Long id, CategoryDto dto) {
        Category updated = Category.builder()
                .name(dto.getName())
                .status(dto.getStatus())
                .icon(dto.getIcon())
                .color(dto.getColor())
                .bg(dto.getBg())
                .build();
        return toDto(updateCategory(id, updated));
    }

    public void deleteCategory(Long id) {
        Category existing = getCategoryById(id);
        categoryRepository.delete(existing);
    }

    public CategoryDto toDto(Category category) {
        return CategoryDto.builder()
                .id(category.getId())
                .name(category.getName())
                .status(category.getStatus())
                .icon(category.getIcon())
                .color(category.getColor())
                .bg(category.getBg())
                .createdAt(category.getCreatedAt())
                .build();
    }
}
