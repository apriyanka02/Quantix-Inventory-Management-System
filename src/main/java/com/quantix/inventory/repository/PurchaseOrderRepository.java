package com.quantix.inventory.repository;

import com.quantix.inventory.entity.PurchaseOrder;
import com.quantix.inventory.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, Long> {
    List<PurchaseOrder> findByUser(User user);
    Optional<PurchaseOrder> findByIdAndUser(Long id, User user);
    Optional<PurchaseOrder> findByPoNumberAndUser(String poNumber, User user);
}

