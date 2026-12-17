package com.quantix.inventory;

import com.quantix.inventory.config.DemoAccountSeeder;
import com.quantix.inventory.dto.ProductRequest;
import com.quantix.inventory.dto.ProductResponse;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.entity.Warehouse;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.repository.WarehouseRepository;
import com.quantix.inventory.security.DemoReadOnlyInterceptor;
import com.quantix.inventory.service.ProductService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class DemoAccountVerificationTest {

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
    private DemoAccountSeeder demoAccountSeeder;

    @Autowired
    private DemoReadOnlyInterceptor demoReadOnlyInterceptor;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    @Value("${quantix.demo.password:Demo@Quantix2026!}")
    private String demoPassword;

    @Test
    @DisplayName("1. Dedicated demo user exists with account_type DEMO")
    void testDedicatedDemoUserExists() {
        Optional<User> demoUserOpt = userRepository.findByEmail(demoEmail);
        assertTrue(demoUserOpt.isPresent(), "Demo user must exist in the database");

        User demoUser = demoUserOpt.get();
        assertEquals(demoEmail, demoUser.getEmail());
        assertEquals("DEMO", demoUser.getAccountType(), "Account type must be DEMO");
    }

    @Test
    @DisplayName("2. Demo password is stored as BCrypt hash without plain text exposure")
    void testDemoPasswordIsBCrypt() {
        User demoUser = userRepository.findByEmail(demoEmail)
                .orElseThrow(() -> new AssertionError("Demo user not found"));

        // BCrypt hash format: $2a$ or $2b$, 60 characters
        assertTrue(demoUser.getPassword().startsWith("$2a$") || demoUser.getPassword().startsWith("$2b$"),
                "Password must be hashed with BCrypt");
        assertEquals(60, demoUser.getPassword().length(), "BCrypt hash length must be exactly 60 characters");
        assertNotEquals(demoPassword, demoUser.getPassword(), "Plain text password must never be stored");
        assertTrue(passwordEncoder.matches(demoPassword, demoUser.getPassword()),
                "BCrypt encoder must match configured demo password against stored hash");
    }

    @Test
    @DisplayName("3. Idempotent seeder: Multiple restarts do not duplicate demo user or demo data")
    void testSeederIdempotencyOnRestart() throws Exception {
        long usersCountBefore = userRepository.count();
        long productsCountBefore = productRepository.count();
        long warehousesCountBefore = warehouseRepository.count();
        long movementsCountBefore = stockMovementRepository.count();

        // Simulate 2 application restarts
        demoAccountSeeder.run();
        demoAccountSeeder.run();

        assertEquals(usersCountBefore, userRepository.count(), "User count must remain unchanged after restart seeder run");
        assertEquals(productsCountBefore, productRepository.count(), "Product count must remain unchanged after restart seeder run");
        assertEquals(warehousesCountBefore, warehouseRepository.count(), "Warehouse count must remain unchanged after restart seeder run");
        assertEquals(movementsCountBefore, stockMovementRepository.count(), "Stock movements count must remain unchanged after restart seeder run");
    }

    @Test
    @DisplayName("4. Demo records are owned by the demo user")
    void testDemoRecordsOwnership() {
        User demoUser = userRepository.findByEmail(demoEmail)
                .orElseThrow(() -> new AssertionError("Demo user not found"));

        List<Product> demoProducts = productRepository.findByUser(demoUser);
        assertFalse(demoProducts.isEmpty(), "Demo user must own sample products");
        for (Product product : demoProducts) {
            assertEquals(demoUser.getId(), product.getUser().getId(), "Product must be owned by demo user");
            assertNotNull(product.getCategory(), "Product category must exist");
        }

        List<Warehouse> demoWarehouses = warehouseRepository.findByUser(demoUser);
        assertFalse(demoWarehouses.isEmpty(), "Demo user must own sample warehouses");
        for (Warehouse warehouse : demoWarehouses) {
            assertEquals(demoUser.getId(), warehouse.getUser().getId(), "Warehouse must be owned by demo user");
        }

        List<StockMovement> demoMovements = stockMovementRepository.findByUser(demoUser);
        assertFalse(demoMovements.isEmpty(), "Demo user must own sample stock movements");
        for (StockMovement movement : demoMovements) {
            assertEquals(demoUser.getId(), movement.getUser().getId(), "Stock movement must be owned by demo user");
        }
    }

    @Test
    @DisplayName("5. Demo data is kept separate from customer records")
    void testDemoAndCustomerDataSeparation() {
        User demoUser = userRepository.findByEmail(demoEmail)
                .orElseThrow(() -> new AssertionError("Demo user not found"));

        // Create a new Customer user
        String customerEmail = "customer_" + System.currentTimeMillis() + "@gmail.com";
        User customerUser = User.builder()
                .name("Real Customer")
                .email(customerEmail)
                .password(passwordEncoder.encode("CustomerPass123!"))
                .accountType("CUSTOMER")
                .build();
        customerUser = userRepository.save(customerUser);

        // 1. When authenticated as Customer:
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(customerEmail, "N/A", Collections.emptyList()));

        // Customer sees 0 products initially (does NOT see demo user's products)
        List<ProductResponse> customerProductsInitial = productService.getAllProducts();
        assertEquals(0, customerProductsInitial.size(), "New customer must not see demo user's products");

        // Customer creates their own product
        ProductRequest customerReq = new ProductRequest();
        customerReq.setName("Customer Private Item");
        customerReq.setSku("CUST-001");
        customerReq.setCategory("Custom Category");
        customerReq.setBuyPrice(100.0);
        customerReq.setSellPrice(150.0);
        customerReq.setQuantity(10);
        customerReq.setThreshold(2);
        customerReq.setDescription("Private customer stock");

        ProductResponse createdByCustomer = productService.createProduct(customerReq);
        assertNotNull(createdByCustomer);

        List<ProductResponse> customerProductsAfter = productService.getAllProducts();
        assertEquals(1, customerProductsAfter.size(), "Customer sees only their own product");
        assertEquals("Customer Private Item", customerProductsAfter.get(0).getName());

        // 2. When authenticated as Demo User:
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(demoEmail, "N/A", Collections.emptyList()));

        List<ProductResponse> demoProducts = productService.getAllProducts();
        assertFalse(demoProducts.isEmpty(), "Demo user sees sample demo products");
        // Verify customer's private item is NOT in demo user's list
        boolean containsCustomerProduct = demoProducts.stream()
                .anyMatch(p -> "Customer Private Item".equals(p.getName()));
        assertFalse(containsCustomerProduct, "Demo user must not see customer's private product");

        // Clear security context
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("6. Demo experience is strictly read-only for mutations (POST, PUT, DELETE)")
    void testDemoExperienceReadOnly() throws Exception {
        // Authenticate as Demo User
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(demoEmail, "N/A", Collections.emptyList()));

        // Attempt POST to business API
        MockHttpServletRequest postRequest = new MockHttpServletRequest("POST", "/api/products");
        MockHttpServletResponse postResponse = new MockHttpServletResponse();
        boolean postAllowed = demoReadOnlyInterceptor.preHandle(postRequest, postResponse, new Object());
        assertFalse(postAllowed, "POST by demo user must be blocked");
        assertEquals(403, postResponse.getStatus(), "Status must be 403 Forbidden");
        assertTrue(postResponse.getContentAsString().contains("Demo account is read-only"));

        // Attempt PUT
        MockHttpServletRequest putRequest = new MockHttpServletRequest("PUT", "/api/products/1");
        MockHttpServletResponse putResponse = new MockHttpServletResponse();
        boolean putAllowed = demoReadOnlyInterceptor.preHandle(putRequest, putResponse, new Object());
        assertFalse(putAllowed, "PUT by demo user must be blocked");
        assertEquals(403, putResponse.getStatus());

        // Attempt DELETE
        MockHttpServletRequest delRequest = new MockHttpServletRequest("DELETE", "/api/products/1");
        MockHttpServletResponse delResponse = new MockHttpServletResponse();
        boolean delAllowed = demoReadOnlyInterceptor.preHandle(delRequest, delResponse, new Object());
        assertFalse(delAllowed, "DELETE by demo user must be blocked");
        assertEquals(403, delResponse.getStatus());

        // But GET must be allowed
        MockHttpServletRequest getRequest = new MockHttpServletRequest("GET", "/api/products");
        MockHttpServletResponse getResponse = new MockHttpServletResponse();
        boolean getAllowed = demoReadOnlyInterceptor.preHandle(getRequest, getResponse, new Object());
        assertTrue(getAllowed, "GET requests by demo user must be allowed");

        // Clear security context
        SecurityContextHolder.clearContext();
    }
}
