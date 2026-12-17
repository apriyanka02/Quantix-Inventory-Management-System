package com.quantix.inventory.config;

import com.quantix.inventory.entity.*;
import com.quantix.inventory.repository.*;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Component
@Order(10)
@RequiredArgsConstructor
public class DemoAccountSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoAccountSeeder.class);

    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final WarehouseRepository warehouseRepository;
    private final StockMovementRepository stockMovementRepository;
    private final CategoryRepository categoryRepository;
    private final BrandRepository brandRepository;
    private final SupplierRepository supplierRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final SaleRepository saleRepository;
    private final StockTransferRepository stockTransferRepository;
    private final AdjustmentRepository adjustmentRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    @Value("${quantix.demo.password:}")
    private String demoPassword;

    @Value("${quantix.demo.name:Demo User}")
    private String demoName;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        // 1. Idempotently create or retrieve dedicated demo user
        User demoUser = userRepository.findByEmail(demoEmail).orElse(null);
        if (demoUser == null) {
            if (demoPassword == null || demoPassword.isBlank()) {
                log.warn("DEMO_PASSWORD not configured; skipping creation of demo user {}", demoEmail);
                return;
            }
            demoUser = User.builder()
                    .name(demoName)
                    .email(demoEmail)
                    .password(passwordEncoder.encode(demoPassword))
                    .accountType("DEMO")
                    .build();
            demoUser = userRepository.save(demoUser);
            log.info("Dedicated Demo account created safely for {}", demoEmail);
        } else if (!"DEMO".equalsIgnoreCase(demoUser.getAccountType())) {
            demoUser.setAccountType("DEMO");
            demoUser = userRepository.save(demoUser);
            log.info("Existing account {} updated to account_type DEMO", demoEmail);
        }

        // Also ensure legacy demo user test@quantix.com has account_type DEMO if present
        Optional<User> legacyDemo = userRepository.findByEmail("test@quantix.com");
        if (legacyDemo.isPresent() && !"DEMO".equalsIgnoreCase(legacyDemo.get().getAccountType())) {
            legacyDemo.get().setAccountType("DEMO");
            userRepository.save(legacyDemo.get());
        }

        // 2. Ensure existing unassigned products are owned by demoUser
        List<Product> unassignedProducts = productRepository.findAll().stream()
                .filter(p -> p.getUser() == null)
                .toList();
        for (Product product : unassignedProducts) {
            product.setUser(demoUser);
            productRepository.save(product);
        }

        // If demo user has no products at all, seed realistic catalog
        if (productRepository.findByUser(demoUser).isEmpty()) {
            seedDemoProducts(demoUser);
        }

        // 3. Ensure existing unassigned warehouses are owned by demoUser, or seed if empty
        List<Warehouse> unassignedWarehouses = warehouseRepository.findAll().stream()
                .filter(w -> w.getUser() == null)
                .toList();
        for (Warehouse warehouse : unassignedWarehouses) {
            warehouse.setUser(demoUser);
            warehouseRepository.save(warehouse);
        }
        if (warehouseRepository.findByUser(demoUser).isEmpty()) {
            seedDemoWarehouses(demoUser);
        }

        // 4. Ensure existing unassigned stock movements are owned by demoUser, or seed if empty
        List<StockMovement> unassignedMovements = stockMovementRepository.findAll().stream()
                .filter(sm -> sm.getUser() == null)
                .toList();
        for (StockMovement movement : unassignedMovements) {
            movement.setUser(demoUser);
            stockMovementRepository.save(movement);
        }
        if (stockMovementRepository.findByUser(demoUser).isEmpty()) {
            seedDemoStockMovements(demoUser);
        }

        // 5. Seed Demo Categories if empty
        if (categoryRepository.findByUser(demoUser).isEmpty()) {
            categoryRepository.saveAll(List.of(
                Category.builder().name("Electronics").status("Active").icon("smartphone").color("#6366f1").bg("#e0e7ff").user(demoUser).build(),
                Category.builder().name("Clothing").status("Active").icon("shirt").color("#3b82f6").bg("#dbeafe").user(demoUser).build(),
                Category.builder().name("Home & Kitchen").status("Active").icon("home").color("#f59e0b").bg("#fef3c7").user(demoUser).build(),
                Category.builder().name("Accessories").status("Active").icon("headphones").color("#ef4444").bg("#fee2e2").user(demoUser).build(),
                Category.builder().name("Computers").status("Active").icon("monitor").color("#8b5cf6").bg("#ede9fe").user(demoUser).build(),
                Category.builder().name("Office Supplies").status("Active").icon("file-text").color("#eab308").bg("#fef08a").user(demoUser).build(),
                Category.builder().name("Beauty & Personal Care").status("Inactive").icon("droplet").color("#06b6d4").bg("#cffafe").user(demoUser).build(),
                Category.builder().name("Sports & Outdoors").status("Inactive").icon("dribbble").color("#10b981").bg("#d1fae5").user(demoUser).build()
            ));
        }

        // 6. Seed Demo Brands if empty
        if (brandRepository.findByUser(demoUser).isEmpty()) {
            brandRepository.saveAll(List.of(
                Brand.builder().name("Apple").status("Active").category("Electronics").icon("monitor").color("#5B5FF8").bg("#EEF2FF").user(demoUser).build(),
                Brand.builder().name("Samsung").status("Active").category("Electronics").icon("smartphone").color("#3B82F6").bg("#EFF6FF").user(demoUser).build(),
                Brand.builder().name("Sony").status("Active").category("Audio").icon("tv").color("#10B981").bg("#ECFDF5").user(demoUser).build(),
                Brand.builder().name("Dell").status("Active").category("Computers").icon("laptop").color("#F59E0B").bg("#FFFBEB").user(demoUser).build(),
                Brand.builder().name("HP").status("Active").category("Computers").icon("printer").color("#6366F1").bg("#EEF2FF").user(demoUser).build(),
                Brand.builder().name("Lenovo").status("Active").category("Computers").icon("laptop-2").color("#EC4899").bg("#FDF2F8").user(demoUser).build(),
                Brand.builder().name("Boat").status("Inactive").category("Audio").icon("headphones").color("#EF4444").bg("#FEF2F2").user(demoUser).build(),
                Brand.builder().name("Zebronics").status("Inactive").category("Accessories").icon("speaker").color("#8B5CF6").bg("#F5F3FF").user(demoUser).build()
            ));
        }

        // 7. Seed Demo Suppliers if empty
        if (supplierRepository.findByUser(demoUser).isEmpty()) {
            supplierRepository.saveAll(List.of(
                Supplier.builder().name("Global Supplies Co.").contactPerson("John Smith").email("john.smith@globalsupplies.com").phone("+1 (212) 555-1001").category("Electronics").status("Active").totalOrders(45).totalSpent(245860.0).user(demoUser).build(),
                Supplier.builder().name("Prime Traders Ltd.").contactPerson("Michael Brown").email("michael.brown@primetraders.com").phone("+1 (310) 555-2002").category("Office Supplies").status("Active").totalOrders(32).totalSpent(187450.0).user(demoUser).build(),
                Supplier.builder().name("SupplyFirst Inc.").contactPerson("Sarah Johnson").email("sarah.johnson@supplyfirst.com").phone("+1 (416) 555-3003").category("Furniture").status("Active").totalOrders(28).totalSpent(156780.0).user(demoUser).build(),
                Supplier.builder().name("NorthWest Distributors").contactPerson("David Wilson").email("david.wilson@northwest.com").phone("+1 (206) 555-4004").category("Electronics").status("Active").totalOrders(25).totalSpent(142300.0).user(demoUser).build(),
                Supplier.builder().name("SmartBuy Solutions").contactPerson("Emily Davis").email("emily.davis@smartbuy.com").phone("+1 (617) 555-5005").category("IT Equipment").status("Inactive").totalOrders(18).totalSpent(98250.0).user(demoUser).build()
            ));
        }

        // 8. Seed Demo Purchase Orders if empty
        if (purchaseOrderRepository.findByUser(demoUser).isEmpty()) {
            purchaseOrderRepository.saveAll(List.of(
                PurchaseOrder.builder().poNumber("PO-001").supplier("Global Supplies Co.").orderDate("2025-06-18").expectedDelivery("2025-06-24").itemsCount(3).totalAmount(245000.0).status("Pending").productName("Laptop").quantity(10).warehouse("Main Warehouse").user(demoUser).build(),
                PurchaseOrder.builder().poNumber("PO-002").supplier("Prime Traders Ltd.").orderDate("2025-06-17").expectedDelivery("2025-06-22").itemsCount(2).totalAmount(85500.0).status("Received").productName("Wireless Mouse").quantity(25).warehouse("Warehouse A").user(demoUser).build(),
                PurchaseOrder.builder().poNumber("PO-003").supplier("SupplyFirst Inc.").orderDate("2025-06-16").expectedDelivery("2025-06-21").itemsCount(4).totalAmount(120000.0).status("Pending").productName("Keyboard").quantity(20).warehouse("Main Warehouse").user(demoUser).build(),
                PurchaseOrder.builder().poNumber("PO-004").supplier("Global Supplies Co.").orderDate("2025-06-14").expectedDelivery("2025-06-19").itemsCount(2).totalAmount(185000.0).status("Received").productName("Monitor").quantity(5).warehouse("Warehouse B").user(demoUser).build(),
                PurchaseOrder.builder().poNumber("PO-005").supplier("Prime Traders Ltd.").orderDate("2025-06-12").expectedDelivery("2025-06-17").itemsCount(3).totalAmount(64500.0).status("Received").productName("USB Cable").quantity(50).warehouse("Main Warehouse").user(demoUser).build()
            ));
        }

        // 9. Seed Demo Sales if empty
        if (saleRepository.findByUser(demoUser).isEmpty()) {
            saleRepository.saveAll(List.of(
                SaleTransaction.builder().invoiceNumber("INV-2023-001").customerName("Acme Corp").saleDate("2025-05-31").totalAmount(50000.0).paymentStatus("Paid").salesChannel("Retail").productName("Laptop").quantity(1).warehouse("Main Warehouse").user(demoUser).build(),
                SaleTransaction.builder().invoiceNumber("INV-2023-002").customerName("Starlight Retailers").saleDate("2025-05-31").totalAmount(1200.0).paymentStatus("Paid").salesChannel("Online Store").productName("Wireless Mouse").quantity(2).warehouse("Warehouse A").user(demoUser).build(),
                SaleTransaction.builder().invoiceNumber("INV-2023-003").customerName("Tech Innovators").saleDate("2025-05-30").totalAmount(2100.0).paymentStatus("Paid").salesChannel("Retail").productName("Keyboard").quantity(3).warehouse("Main Warehouse").user(demoUser).build(),
                SaleTransaction.builder().invoiceNumber("INV-2023-004").customerName("Apex Logistics").saleDate("2025-05-30").totalAmount(300.0).paymentStatus("Pending").salesChannel("Wholesale").productName("USB Cable").quantity(2).warehouse("Main Warehouse").user(demoUser).build(),
                SaleTransaction.builder().invoiceNumber("INV-2023-005").customerName("Horizon Partners").saleDate("2025-05-30").totalAmount(1500.0).paymentStatus("Paid").salesChannel("Retail").productName("Laptop Bag").quantity(1).warehouse("Warehouse B").user(demoUser).build()
            ));
        }

        // 10. Seed Demo Transfers if empty
        if (stockTransferRepository.findByUser(demoUser).isEmpty()) {
            stockTransferRepository.saveAll(List.of(
                StockTransfer.builder().transferNumber("ST-001").sourceWarehouse("Main Warehouse").destinationWarehouse("Warehouse A").productName("Laptop").sku("SKU1234").quantity(5).status("Completed").transferDate("2025-06-18").user(demoUser).build(),
                StockTransfer.builder().transferNumber("ST-002").sourceWarehouse("Warehouse A").destinationWarehouse("Warehouse B").productName("Wireless Mouse").sku("SKU1235").quantity(10).status("Completed").transferDate("2025-06-17").user(demoUser).build(),
                StockTransfer.builder().transferNumber("ST-003").sourceWarehouse("Main Warehouse").destinationWarehouse("East Warehouse").productName("Keyboard").sku("SKU1236").quantity(8).status("Pending").transferDate("2025-06-16").user(demoUser).build()
            ));
        }

        // 11. Seed Demo Adjustments if empty
        if (adjustmentRepository.findByUser(demoUser).isEmpty()) {
            adjustmentRepository.saveAll(List.of(
                Adjustment.builder().adjustmentNumber("ADJ-001").productName("Wireless Mouse").sku("SKU1235").warehouse("Warehouse A").quantity(-2).reason("Damaged in transit").status("Completed").adjustmentDate("2025-06-18").user(demoUser).build(),
                Adjustment.builder().adjustmentNumber("ADJ-002").productName("Keyboard").sku("SKU1236").warehouse("Main Warehouse").quantity(5).reason("Physical count surplus").status("Completed").adjustmentDate("2025-06-17").user(demoUser).build(),
                Adjustment.builder().adjustmentNumber("ADJ-003").productName("USB Cable").sku("SKU1237").warehouse("Warehouse B").quantity(-1).reason("Defective packaging").status("Completed").adjustmentDate("2025-06-15").user(demoUser).build()
            ));
        }

        log.info("Demo account records successfully verified and owned by user: {}", demoEmail);
    }

    private void seedDemoProducts(User demoUser) {
        List<Product> demoProducts = List.of(
            Product.builder().name("Laptop").sku("SKU1234").category("Electronics").buyPrice(40000.0).sellPrice(50000.0).quantity(45).threshold(10).lifecycleStatus("Active").warehouse("Main Warehouse").user(demoUser).build(),
            Product.builder().name("Wireless Mouse").sku("SKU1235").category("Electronics").buyPrice(500.0).sellPrice(800.0).quantity(3).threshold(10).lifecycleStatus("Active").warehouse("Warehouse A").user(demoUser).build(),
            Product.builder().name("Keyboard").sku("SKU1236").category("Electronics").buyPrice(700.0).sellPrice(1200.0).quantity(15).threshold(10).lifecycleStatus("Active").warehouse("Main Warehouse").user(demoUser).build(),
            Product.builder().name("USB Cable").sku("SKU1237").category("Accessories").buyPrice(150.0).sellPrice(250.0).quantity(8).threshold(10).lifecycleStatus("Active").warehouse("Main Warehouse").user(demoUser).build(),
            Product.builder().name("Laptop Bag").sku("SKU1238").category("Accessories").buyPrice(800.0).sellPrice(1500.0).quantity(0).threshold(5).lifecycleStatus("Active").warehouse("Warehouse B").user(demoUser).build(),
            Product.builder().name("Headphones").sku("SKU1239").category("Electronics").buyPrice(1200.0).sellPrice(2000.0).quantity(25).threshold(10).lifecycleStatus("Active").warehouse("Main Warehouse").user(demoUser).build(),
            Product.builder().name("Monitor").sku("SKU1240").category("Electronics").buyPrice(6000.0).sellPrice(8500.0).quantity(7).threshold(10).lifecycleStatus("Active").warehouse("Warehouse B").user(demoUser).build(),
            Product.builder().name("Smartphone").sku("SKU1241").category("Electronics").buyPrice(15000.0).sellPrice(18000.0).quantity(12).threshold(5).lifecycleStatus("Active").warehouse("Main Warehouse").user(demoUser).build()
        );
        productRepository.saveAll(demoProducts);
    }

    private void seedDemoWarehouses(User demoUser) {
        warehouseRepository.saveAll(List.of(
            Warehouse.builder().name("Main Warehouse").code("WH-001").location("New York, USA").capacity(50000).used(32450).status("Active").manager("John Smith").user(demoUser).build(),
            Warehouse.builder().name("Warehouse A").code("WH-002").location("Los Angeles, USA").capacity(30000).used(18200).status("Active").manager("Michael Brown").user(demoUser).build(),
            Warehouse.builder().name("Warehouse B").code("WH-003").location("Chicago, USA").capacity(20000).used(14850).status("Active").manager("David Wilson").user(demoUser).build(),
            Warehouse.builder().name("East Warehouse").code("WH-004").location("Miami, USA").capacity(15000).used(7250).status("Active").manager("Sarah Johnson").user(demoUser).build(),
            Warehouse.builder().name("West Warehouse").code("WH-005").location("Dallas, USA").capacity(10000).used(5600).status("Active").manager("James Taylor").user(demoUser).build(),
            Warehouse.builder().name("North Warehouse").code("WH-006").location("Seattle, USA").capacity(8000).used(4200).status("Inactive").manager("Robert Martinez").user(demoUser).build(),
            Warehouse.builder().name("South Warehouse").code("WH-007").location("Atlanta, USA").capacity(7000).used(2800).status("Active").manager("Emily Davis").user(demoUser).build(),
            Warehouse.builder().name("Overflow Warehouse").code("WH-008").location("Houston, USA").capacity(5000).used(2300).status("Inactive").manager("William Anderson").user(demoUser).build()
        ));
    }

    private void seedDemoStockMovements(User demoUser) {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd MMM yyyy hh:mm a", Locale.ENGLISH);
        LocalDateTime baseDate = LocalDateTime.parse("18 Jun 2025 10:30 AM", formatter);
        String[] types = {"Stock In", "Stock Out", "Transfer", "Adjustment"};
        String[] products = {"Laptop", "Wireless Mouse", "Keyboard", "Monitor", "Office Chair", "USB Cable", "Headphones", "Printer", "Webcam", "Desk Lamp"};
        String[] warehouses = {"Main Warehouse", "Warehouse A", "Warehouse B"};
        String[] reasons = {"Purchase", "Sale", "Transfer to Warehouse B", "Damaged Stock", "Stock Count", "Transfer from Warehouse A", "Found in Audit", "Bulk Sale", "Transfer from Main"};

        List<StockMovement> movements = new ArrayList<>();
        for (int i = 1; i <= 25; i++) {
            String type = types[i % types.length];
            Integer qtyIn = null;
            Integer qtyOut = null;
            if ("Stock In".equals(type)) qtyIn = (i * 10) % 50 + 10;
            else if ("Stock Out".equals(type)) qtyOut = (i * 5) % 20 + 5;
            else if ("Adjustment".equals(type)) {
                if (i % 2 == 0) qtyIn = 2;
                else qtyOut = 1;
            }
            movements.add(StockMovement.builder()
                    .movementDate(baseDate.minusHours(i * 3L).minusMinutes(i * 15L))
                    .movementType(type)
                    .productName(products[i % products.length])
                    .sku(String.format("SKU%04d", 1000 + i))
                    .referenceNo(String.format("REF-DEMO-%04d", i))
                    .warehouse(warehouses[i % warehouses.length])
                    .quantityIn(qtyIn)
                    .quantityOut(qtyOut)
                    .balance(100 - i)
                    .reason(reasons[i % reasons.length])
                    .performedBy(i % 3 == 0 ? "Manager" : "Demo User")
                    .user(demoUser)
                    .build());
        }
        stockMovementRepository.saveAll(movements);
    }
}
