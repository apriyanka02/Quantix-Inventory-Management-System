package com.quantix.inventory.repository;

import com.quantix.inventory.entity.Brand;
import com.quantix.inventory.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BrandRepository extends JpaRepository<Brand, Long> {
    List<Brand> findByUser(User user);
    Optional<Brand> findByIdAndUser(Long id, User user);
    boolean existsByNameIgnoreCaseAndUser(String name, User user);
}

