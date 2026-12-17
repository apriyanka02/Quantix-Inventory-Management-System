package com.quantix.inventory.repository;

import com.quantix.inventory.entity.User;
import com.quantix.inventory.entity.Warehouse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WarehouseRepository extends JpaRepository<Warehouse, Long> {
    List<Warehouse> findByUser(User user);
    List<Warehouse> findByUserId(Long userId);
    Optional<Warehouse> findByIdAndUser(Long id, User user);
    Optional<Warehouse> findByIdAndUserId(Long id, Long userId);
    boolean existsByIdAndUserId(Long id, Long userId);
    boolean existsByCodeIgnoreCaseAndUser(String code, User user);
    boolean existsByCodeIgnoreCaseAndUserAndIdNot(String code, User user, Long id);
    void deleteByIdAndUserId(Long id, Long userId);
}

