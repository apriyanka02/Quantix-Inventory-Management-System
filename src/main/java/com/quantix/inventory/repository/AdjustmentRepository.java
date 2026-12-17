package com.quantix.inventory.repository;

import com.quantix.inventory.entity.Adjustment;
import com.quantix.inventory.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AdjustmentRepository extends JpaRepository<Adjustment, Long> {
    List<Adjustment> findByUser(User user);
    Optional<Adjustment> findByIdAndUser(Long id, User user);
}

