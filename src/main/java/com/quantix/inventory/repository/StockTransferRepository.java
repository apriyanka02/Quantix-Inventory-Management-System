package com.quantix.inventory.repository;

import com.quantix.inventory.entity.StockTransfer;
import com.quantix.inventory.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StockTransferRepository extends JpaRepository<StockTransfer, Long> {
    List<StockTransfer> findByUser(User user);
    Optional<StockTransfer> findByIdAndUser(Long id, User user);
    boolean existsByTransferNumberAndUser(String transferNumber, User user);
}

