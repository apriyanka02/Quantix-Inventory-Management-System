package com.quantix.inventory.repository;

import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    List<StockMovement> findByUser(User user);
    List<StockMovement> findByUserId(Long userId);
    Optional<StockMovement> findByIdAndUser(Long id, User user);
    Optional<StockMovement> findByIdAndUserId(Long id, Long userId);
    boolean existsByReferenceNoIgnoreCaseAndUser(String referenceNo, User user);
    boolean existsByReferenceNoIgnoreCaseAndUserAndIdNot(String referenceNo, User user, Long id);

    @Query("SELECT s FROM StockMovement s WHERE " +
           "s.user = :user AND " +
           "(:searchTerm IS NULL OR :searchTerm = '' OR LOWER(s.productName) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
           "OR LOWER(s.sku) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
           "OR LOWER(s.referenceNo) LIKE LOWER(CONCAT('%', :searchTerm, '%'))) " +
           "AND (:movementType IS NULL OR :movementType = '' OR s.movementType = :movementType) " +
           "AND (:warehouse IS NULL OR :warehouse = '' OR s.warehouse = :warehouse)")
    Page<StockMovement> findByUserAndFilters(
            @Param("user") User user,
            @Param("searchTerm") String searchTerm,
            @Param("movementType") String movementType,
            @Param("warehouse") String warehouse,
            Pageable pageable);

    @Query("SELECT s FROM StockMovement s WHERE " +
           "s.user = :user AND " +
           "(:searchTerm IS NULL OR :searchTerm = '' OR LOWER(s.productName) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
           "OR LOWER(s.sku) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
           "OR LOWER(s.referenceNo) LIKE LOWER(CONCAT('%', :searchTerm, '%'))) " +
           "AND (:movementType IS NULL OR :movementType = '' OR s.movementType = :movementType) " +
           "AND (:warehouse IS NULL OR :warehouse = '' OR s.warehouse = :warehouse)")
    List<StockMovement> findListByUserAndFilters(
            @Param("user") User user,
            @Param("searchTerm") String searchTerm,
            @Param("movementType") String movementType,
            @Param("warehouse") String warehouse);

    @Query("SELECT s FROM StockMovement s WHERE " +
           "(:searchTerm IS NULL OR :searchTerm = '' OR LOWER(s.productName) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
           "OR LOWER(s.sku) LIKE LOWER(CONCAT('%', :searchTerm, '%')) " +
           "OR LOWER(s.referenceNo) LIKE LOWER(CONCAT('%', :searchTerm, '%'))) " +
           "AND (:movementType IS NULL OR :movementType = '' OR s.movementType = :movementType) " +
           "AND (:warehouse IS NULL OR :warehouse = '' OR s.warehouse = :warehouse)")
    Page<StockMovement> findByFilters(
            @Param("searchTerm") String searchTerm,
            @Param("movementType") String movementType,
            @Param("warehouse") String warehouse,
            Pageable pageable);
}

