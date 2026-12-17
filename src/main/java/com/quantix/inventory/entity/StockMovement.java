package com.quantix.inventory.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "stock_movements",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_stock_movements_user_ref", columnNames = {"user_id", "reference_no"})
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StockMovement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String movementType;

    @Column(nullable = false)
    private String productName;

    @Column(nullable = false)
    private String sku;

    @Column(name = "reference_no", nullable = false)
    private String referenceNo;

    @Column(nullable = false)
    private String warehouse;

    @Column
    private Integer quantityIn;

    @Column
    private Integer quantityOut;

    @Column(nullable = false)
    private Integer balance;

    @Column
    private String reason;

    @Column(nullable = false)
    private String performedBy;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private LocalDateTime movementDate;
}
