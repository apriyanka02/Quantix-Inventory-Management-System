package com.quantix.inventory.repository;

import com.quantix.inventory.entity.SaleTransaction;
import com.quantix.inventory.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SaleRepository extends JpaRepository<SaleTransaction, Long> {
    List<SaleTransaction> findByUser(User user);
    Optional<SaleTransaction> findByIdAndUser(Long id, User user);
    Optional<SaleTransaction> findByInvoiceNumberAndUser(String invoiceNumber, User user);
}

