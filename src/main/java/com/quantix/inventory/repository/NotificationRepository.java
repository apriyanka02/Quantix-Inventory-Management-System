package com.quantix.inventory.repository;

import com.quantix.inventory.entity.Notification;
import com.quantix.inventory.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByUserAndDismissedFalseOrderByIdDesc(User user);
    List<Notification> findByUser(User user);
    Optional<Notification> findByUserAndEventKey(User user, String eventKey);
    boolean existsByUserAndEventKey(User user, String eventKey);
}

