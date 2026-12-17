package com.quantix.inventory;

import com.quantix.inventory.controller.AuthController;
import com.quantix.inventory.dto.ProductRequest;
import com.quantix.inventory.dto.ProductResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.dto.WarehouseRequest;
import com.quantix.inventory.dto.WarehouseResponse;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.entity.Warehouse;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.repository.WarehouseRepository;
import com.quantix.inventory.service.ProductService;
import com.quantix.inventory.service.StockMovementService;
import com.quantix.inventory.service.WarehouseService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class DataIsolationVerificationTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private WarehouseRepository warehouseRepository;

    @Autowired
    private StockMovementRepository stockMovementRepository;

    @Autowired
    private ProductService productService;

    @Autowired
    private WarehouseService warehouseService;

    @Autowired
    private StockMovementService stockMovementService;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    private User createCustomer(String prefix) {
        long ts = System.currentTimeMillis();
        String email = prefix + "_" + ts + "@quantix-test.com";
        RegisterRequest req = new RegisterRequest();
        req.setName(prefix + " User");
        req.setEmail(email);
        req.setPassword("SecurePass123!");
        req.setConfirmPassword("SecurePass123!");
        authController.register(req);
        return userRepository.findByEmail(email).orElseThrow();
    }

    private void authenticateAs(String email) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, "N/A", Collections.emptyList()));
    }

    @Test
    @DisplayName("1. Product isolation: Customers only see their own products; Demo user sees demo products")
    void testProductListIsolation() {
        User custA = createCustomer("prod_iso_a");
        User custB = createCustomer("prod_iso_b");

        // Customer A creates product
        authenticateAs(custA.getEmail());
        ProductRequest reqA = ProductRequest.builder()
                .name("Customer A Product")
                .sku("SKU-CUSTA-001")
                .category("Electronics")
                .buyPrice(100.0)
                .sellPrice(150.0)
                .quantity(10)
                .threshold(2)
                .build();
        ProductResponse resA = productService.createProduct(reqA);
        assertNotNull(resA);
        assertNotNull(resA.getId());

        // Verify in DB that Customer A owns this product
        Product dbProdA = productRepository.findById(resA.getId()).orElseThrow();
        assertEquals(custA.getId(), dbProdA.getUser().getId());

        // Customer B creates product
        authenticateAs(custB.getEmail());
        ProductRequest reqB = ProductRequest.builder()
                .name("Customer B Product")
                .sku("SKU-CUSTB-001")
                .category("Hardware")
                .buyPrice(200.0)
                .sellPrice(280.0)
                .quantity(25)
                .threshold(5)
                .build();
        ProductResponse resB = productService.createProduct(reqB);
        assertNotNull(resB);
        assertNotNull(resB.getId());

        // Verify in DB that Customer B owns this product
        Product dbProdB = productRepository.findById(resB.getId()).orElseThrow();
        assertEquals(custB.getId(), dbProdB.getUser().getId());

        // 1. Verify Customer A sees ONLY Product A
        authenticateAs(custA.getEmail());
        List<ProductResponse> listA = productService.getAllProducts();
        assertEquals(1, listA.size());
        assertEquals("Customer A Product", listA.get(0).getName());

        // 2. Verify Customer B sees ONLY Product B
        authenticateAs(custB.getEmail());
        List<ProductResponse> listB = productService.getAllProducts();
        assertEquals(1, listB.size());
        assertEquals("Customer B Product", listB.get(0).getName());

        // 3. Verify Demo User sees demo products and NOT Customer A or B products
        authenticateAs(demoEmail);
        List<ProductResponse> demoList = productService.getAllProducts();
        assertFalse(demoList.isEmpty(), "Demo user must see sample products");
        boolean containsA = demoList.stream().anyMatch(p -> "Customer A Product".equals(p.getName()));
        boolean containsB = demoList.stream().anyMatch(p -> "Customer B Product".equals(p.getName()));
        assertFalse(containsA, "Demo user must not see Customer A's product");
        assertFalse(containsB, "Demo user must not see Customer B's product");

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("2. Product ownership verification: Reading, updating, or deleting another customer's product by ID returns 403 Forbidden")
    void testProductCrossCustomerAccessForbidden() {
        User custA = createCustomer("sec_a");
        User custB = createCustomer("sec_b");

        // Customer A creates product
        authenticateAs(custA.getEmail());
        ProductResponse resA = productService.createProduct(ProductRequest.builder()
                .name("Target Product of A")
                .sku("SKU-TARGET-A")
                .category("Confidential")
                .buyPrice(500.0)
                .sellPrice(900.0)
                .quantity(5)
                .threshold(1)
                .build());
        Long productAId = resA.getId();

        // Customer B logs in and attempts to access Customer A's product
        authenticateAs(custB.getEmail());

        // Attempt GET by ID
        ResponseStatusException exGet = assertThrows(ResponseStatusException.class, () -> {
            productService.getProductById(productAId);
        }, "Customer B must not be able to read Customer A's product by ID");
        assertEquals(HttpStatus.FORBIDDEN, exGet.getStatusCode());

        // Attempt PUT by ID
        ProductRequest maliciousUpdate = ProductRequest.builder()
                .name("Hacked Product")
                .sku("HACK-001")
                .category("Malicious")
                .buyPrice(1.0)
                .sellPrice(1.0)
                .quantity(0)
                .threshold(0)
                .build();

        ResponseStatusException exPut = assertThrows(ResponseStatusException.class, () -> {
            productService.updateProduct(productAId, maliciousUpdate);
        }, "Customer B must not be able to update Customer A's product by ID");
        assertEquals(HttpStatus.FORBIDDEN, exPut.getStatusCode());

        // Verify product in DB was NOT modified
        Product untouchedProduct = productRepository.findById(productAId).orElseThrow();
        assertEquals("Target Product of A", untouchedProduct.getName());

        // Attempt DELETE by ID
        ResponseStatusException exDel = assertThrows(ResponseStatusException.class, () -> {
            productService.deleteProduct(productAId);
        }, "Customer B must not be able to delete Customer A's product by ID");
        assertEquals(HttpStatus.FORBIDDEN, exDel.getStatusCode());

        // Verify product still exists in DB
        assertTrue(productRepository.existsById(productAId));

        // Customer A can successfully read, update, and delete their own product
        authenticateAs(custA.getEmail());
        ProductResponse readByOwner = productService.getProductById(productAId);
        assertEquals("Target Product of A", readByOwner.getName());

        ProductRequest ownerUpdate = ProductRequest.builder()
                .name("Updated by Owner A")
                .sku("SKU-TARGET-A")
                .category("Confidential")
                .buyPrice(550.0)
                .sellPrice(950.0)
                .quantity(10)
                .threshold(2)
                .build();
        ProductResponse updatedByOwner = productService.updateProduct(productAId, ownerUpdate);
        assertEquals("Updated by Owner A", updatedByOwner.getName());

        productService.deleteProduct(productAId);
        assertFalse(productRepository.existsById(productAId));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("3. Warehouse isolation & ownership: Customers isolated; Cross-customer access returns 403 Forbidden")
    void testWarehouseIsolationAndProtection() {
        User custA = createCustomer("wh_a");
        User custB = createCustomer("wh_b");

        // Customer A creates warehouse
        authenticateAs(custA.getEmail());
        long ts = System.currentTimeMillis();
        WarehouseResponse whA = warehouseService.createWarehouse(WarehouseRequest.builder()
                .name("Warehouse Alpha")
                .code("WHA-" + ts)
                .location("City A")
                .capacity(10000)
                .used(2500)
                .status("Active")
                .manager("Manager A")
                .build());
        assertNotNull(whA.getId());

        // Customer B creates warehouse
        authenticateAs(custB.getEmail());
        WarehouseResponse whB = warehouseService.createWarehouse(WarehouseRequest.builder()
                .name("Warehouse Beta")
                .code("WHB-" + ts)
                .location("City B")
                .capacity(20000)
                .used(5000)
                .status("Active")
                .manager("Manager B")
                .build());
        assertNotNull(whB.getId());

        // Verify Customer A sees ONLY Warehouse Alpha
        authenticateAs(custA.getEmail());
        List<WarehouseResponse> listA = warehouseService.getAllWarehouses();
        assertEquals(1, listA.size());
        assertEquals("Warehouse Alpha", listA.get(0).getName());

        // Verify Customer B sees ONLY Warehouse Beta
        authenticateAs(custB.getEmail());
        List<WarehouseResponse> listB = warehouseService.getAllWarehouses();
        assertEquals(1, listB.size());
        assertEquals("Warehouse Beta", listB.get(0).getName());

        // Cross-customer access attempts by Customer B on Warehouse A
        ResponseStatusException exGet = assertThrows(ResponseStatusException.class, () -> {
            warehouseService.getWarehouseById(whA.getId());
        });
        assertEquals(HttpStatus.FORBIDDEN, exGet.getStatusCode());

        ResponseStatusException exPut = assertThrows(ResponseStatusException.class, () -> {
            warehouseService.updateWarehouse(whA.getId(), WarehouseRequest.builder()
                    .name("Hacked Warehouse")
                    .code("HACK-WH")
                    .location("Unknown")
                    .capacity(0)
                    .used(0)
                    .status("Inactive")
                    .manager("Hacker")
                    .build());
        });
        assertEquals(HttpStatus.FORBIDDEN, exPut.getStatusCode());

        ResponseStatusException exDel = assertThrows(ResponseStatusException.class, () -> {
            warehouseService.deleteWarehouse(whA.getId());
        });
        assertEquals(HttpStatus.FORBIDDEN, exDel.getStatusCode());

        // Verify Warehouse A untouched in DB
        Warehouse dbWhA = warehouseRepository.findById(whA.getId()).orElseThrow();
        assertEquals("Warehouse Alpha", dbWhA.getName());

        // Customer A can read, update, and delete their warehouse
        authenticateAs(custA.getEmail());
        WarehouseResponse ownerWh = warehouseService.getWarehouseById(whA.getId());
        assertEquals("Warehouse Alpha", ownerWh.getName());

        warehouseService.deleteWarehouse(whA.getId());
        assertFalse(warehouseRepository.existsById(whA.getId()));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("4. Stock Movement isolation: Customers see only their own movements; Demo user sees sample movements")
    void testStockMovementIsolation() {
        User cust = createCustomer("move_cust");

        // Authenticate as new customer: stock movements are empty
        authenticateAs(cust.getEmail());
        Page<StockMovement> custMovements = stockMovementService.getMovements(null, null, null, 0, 10);
        assertEquals(0, custMovements.getTotalElements(), "New customer must have 0 stock movements");

        Map<String, Object> custAnalytics = stockMovementService.getAnalytics(null, null, null);
        @SuppressWarnings("unchecked")
        Map<String, Object> custSummary = (Map<String, Object>) custAnalytics.get("typeSummary");
        assertEquals(0, custSummary.get("Total"));

        // Authenticate as Demo user: demo stock movements are present
        authenticateAs(demoEmail);
        Page<StockMovement> demoMovements = stockMovementService.getMovements(null, null, null, 0, 10);
        assertTrue(demoMovements.getTotalElements() > 0, "Demo user must see sample stock movements");

        Map<String, Object> demoAnalytics = stockMovementService.getAnalytics(null, null, null);
        @SuppressWarnings("unchecked")
        Map<String, Object> demoSummary = (Map<String, Object>) demoAnalytics.get("typeSummary");
        assertTrue((int) demoSummary.get("Total") > 0);

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("5. Server-side identity enforcement: Client cannot spoof owner ID")
    void testCannotSpoofOwnerIdentity() {
        User custA = createCustomer("spoof_a");
        User custB = createCustomer("spoof_b");

        // Even if an attacker knows Customer B's ID, logging in as Customer A assigns Customer A as owner
        authenticateAs(custA.getEmail());
        ProductResponse created = productService.createProduct(ProductRequest.builder()
                .name("Spoof Proof Item")
                .sku("SPOOF-01")
                .category("Test")
                .buyPrice(50.0)
                .sellPrice(75.0)
                .quantity(1)
                .threshold(1)
                .build());

        Product productInDb = productRepository.findById(created.getId()).orElseThrow();
        assertEquals(custA.getId(), productInDb.getUser().getId(),
                "Product owner must be strictly derived from SecurityContext, never from client input");
        assertNotEquals(custB.getId(), productInDb.getUser().getId());

        SecurityContextHolder.clearContext();
    }
}

