package com.quantix.inventory;

import com.quantix.inventory.controller.AuthController;
import com.quantix.inventory.dto.ProductRequest;
import com.quantix.inventory.dto.ProductResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.repository.WarehouseRepository;
import com.quantix.inventory.service.AuthService;
import com.quantix.inventory.service.DashboardService;
import com.quantix.inventory.service.ProductService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class CustomerRegistrationVerificationTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private WarehouseRepository warehouseRepository;

    @Autowired
    private StockMovementRepository stockMovementRepository;

    @Autowired
    private DashboardService dashboardService;

    @Autowired
    private ProductService productService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    @DisplayName("1. Register two separate real customers and verify CUSTOMER account_type, BCrypt, and uniqueness")
    void testRegisterTwoSeparateCustomers() {
        long ts = System.currentTimeMillis();
        String customer1Email = "cust_alpha_" + ts + "@example.com";
        String customer2Email = "cust_beta_" + ts + "@example.com";
        String rawPassword1 = "AlphaSecretPass123!";
        String rawPassword2 = "BetaSecretPass123!";

        // Register Customer 1
        RegisterRequest req1 = new RegisterRequest();
        req1.setName("Alpha Customer");
        req1.setEmail(customer1Email);
        req1.setPassword(rawPassword1);
        req1.setConfirmPassword(rawPassword1);

        ResponseEntity<?> res1 = authController.register(req1);
        assertEquals(HttpStatus.OK, res1.getStatusCode());

        // Register Customer 2
        RegisterRequest req2 = new RegisterRequest();
        req2.setName("Beta Customer");
        req2.setEmail(customer2Email);
        req2.setPassword(rawPassword2);
        req2.setConfirmPassword(rawPassword2);

        ResponseEntity<?> res2 = authController.register(req2);
        assertEquals(HttpStatus.OK, res2.getStatusCode());

        // Verify Customer 1 in DB
        Optional<User> user1Opt = userRepository.findByEmail(customer1Email);
        assertTrue(user1Opt.isPresent());
        User user1 = user1Opt.get();
        assertEquals("CUSTOMER", user1.getAccountType(), "Customer 1 must have account_type CUSTOMER");
        assertEquals("Alpha Customer", user1.getName());
        assertTrue(user1.getPassword().startsWith("$2a$") || user1.getPassword().startsWith("$2b$"));
        assertTrue(passwordEncoder.matches(rawPassword1, user1.getPassword()));

        // Verify Customer 2 in DB
        Optional<User> user2Opt = userRepository.findByEmail(customer2Email);
        assertTrue(user2Opt.isPresent());
        User user2 = user2Opt.get();
        assertEquals("CUSTOMER", user2.getAccountType(), "Customer 2 must have account_type CUSTOMER");
        assertEquals("Beta Customer", user2.getName());
        assertTrue(user2.getPassword().startsWith("$2a$") || user2.getPassword().startsWith("$2b$"));
        assertTrue(passwordEncoder.matches(rawPassword2, user2.getPassword()));

        // Verify Email Uniqueness: Attempting to re-register Customer 1 fails
        RegisterRequest duplicateReq = new RegisterRequest();
        duplicateReq.setName("Alpha Imposter");
        duplicateReq.setEmail(customer1Email);
        duplicateReq.setPassword(rawPassword1);
        duplicateReq.setConfirmPassword(rawPassword1);

        ResponseEntity<?> dupRes = authController.register(duplicateReq);
        assertEquals(HttpStatus.BAD_REQUEST, dupRes.getStatusCode(), "Duplicate registration must be rejected");
    }

    @Test
    @DisplayName("2. Verify newly registered customer has NO demo data, NO sample products, warehouses, or stock movements")
    void testNewCustomerHasNoSampleData() {
        String email = "clean_cust_" + System.currentTimeMillis() + "@example.com";
        RegisterRequest req = new RegisterRequest();
        req.setName("Clean Slate User");
        req.setEmail(email);
        req.setPassword("SecurePassword123!");
        req.setConfirmPassword("SecurePassword123!");

        authController.register(req);
        User user = userRepository.findByEmail(email).orElseThrow();

        // Verify no sample records created for this customer
        List<Product> products = productRepository.findByUser(user);
        assertEquals(0, products.size(), "New customer must have 0 products");

        List<com.quantix.inventory.entity.Warehouse> warehouses = warehouseRepository.findByUser(user);
        assertEquals(0, warehouses.size(), "New customer must have 0 warehouses");

        List<com.quantix.inventory.entity.StockMovement> movements = stockMovementRepository.findByUser(user);
        assertEquals(0, movements.size(), "New customer must have 0 stock movements");
    }

    @Test
    @DisplayName("3. Verify new customer sees empty inventory dashboard with onboarding guidance")
    void testNewCustomerEmptyDashboardWithOnboarding() {
        String email = "onboarding_cust_" + System.currentTimeMillis() + "@example.com";
        RegisterRequest req = new RegisterRequest();
        req.setName("Jane Onboarding");
        req.setEmail(email);
        req.setPassword("SecurePassword123!");
        req.setConfirmPassword("SecurePassword123!");

        authController.register(req);

        // Authenticate as this customer
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, "N/A", Collections.emptyList()));

        Map<String, Object> dashboardData = dashboardService.getDashboardData();
        assertNotNull(dashboardData);
        assertEquals(true, dashboardData.get("isEmpty"), "Dashboard must be flagged isEmpty for new customer");

        // KPI stats must be 0
        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) dashboardData.get("stats");
        assertNotNull(stats);
        assertEquals(0, stats.get("totalProducts"));
        assertEquals("₹ 0", stats.get("totalSales"));
        assertEquals("₹ 0", stats.get("totalRevenue"));
        assertEquals("₹ 0", stats.get("totalProfit"));

        // Lists must be empty
        @SuppressWarnings("unchecked")
        List<?> alerts = (List<?>) dashboardData.get("lowStockAlerts");
        assertTrue(alerts.isEmpty(), "Low stock alerts must be empty");

        @SuppressWarnings("unchecked")
        List<?> sales = (List<?>) dashboardData.get("recentSales");
        assertTrue(sales.isEmpty(), "Recent sales must be empty");

        @SuppressWarnings("unchecked")
        List<?> forecast = (List<?>) dashboardData.get("aiForecast");
        assertTrue(forecast.isEmpty(), "AI forecast must be empty");

        // Onboarding guidance must be present
        @SuppressWarnings("unchecked")
        Map<String, Object> onboarding = (Map<String, Object>) dashboardData.get("onboarding");
        assertNotNull(onboarding, "Onboarding guidance must be provided");
        assertTrue(((String) onboarding.get("welcomeTitle")).contains("Jane Onboarding"));
        assertEquals("EMPTY_INVENTORY", onboarding.get("status"));
        assertNotNull(onboarding.get("message"));

        @SuppressWarnings("unchecked")
        List<?> steps = (List<?>) onboarding.get("steps");
        assertNotNull(steps);
        assertEquals(3, steps.size(), "Should provide 3 clear onboarding steps");

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("4. Isolation test: Two customers' data remain completely private and isolated")
    void testCustomerDataIsolation() {
        long ts = System.currentTimeMillis();
        String emailA = "isolation_a_" + ts + "@example.com";
        String emailB = "isolation_b_" + ts + "@example.com";

        authController.register(new RegisterRequest() {{
            setName("User A"); setEmail(emailA); setPassword("PassA12345!"); setConfirmPassword("PassA12345!");
        }});
        authController.register(new RegisterRequest() {{
            setName("User B"); setEmail(emailB); setPassword("PassB12345!"); setConfirmPassword("PassB12345!");
        }});

        // Customer A logs in and adds a product
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(emailA, "N/A", Collections.emptyList()));

        ProductRequest prodReqA = new ProductRequest();
        prodReqA.setName("Exclusive Item of A");
        prodReqA.setSku("SKU-A-01");
        prodReqA.setCategory("Category A");
        prodReqA.setBuyPrice(500.0);
        prodReqA.setSellPrice(800.0);
        prodReqA.setQuantity(20);
        prodReqA.setThreshold(5);

        ProductResponse createdA = productService.createProduct(prodReqA);
        assertNotNull(createdA);

        List<ProductResponse> listForA = productService.getAllProducts();
        assertEquals(1, listForA.size());
        assertEquals("Exclusive Item of A", listForA.get(0).getName());

        // Customer B logs in: MUST NOT see Customer A's product
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(emailB, "N/A", Collections.emptyList()));

        List<ProductResponse> listForB = productService.getAllProducts();
        assertEquals(0, listForB.size(), "Customer B must not see Customer A's product");

        // Customer B adds their own product
        ProductRequest prodReqB = new ProductRequest();
        prodReqB.setName("Exclusive Item of B");
        prodReqB.setSku("SKU-B-01");
        prodReqB.setCategory("Category B");
        prodReqB.setBuyPrice(200.0);
        prodReqB.setSellPrice(350.0);
        prodReqB.setQuantity(15);
        prodReqB.setThreshold(3);

        productService.createProduct(prodReqB);
        List<ProductResponse> listForBAfter = productService.getAllProducts();
        assertEquals(1, listForBAfter.size());
        assertEquals("Exclusive Item of B", listForBAfter.get(0).getName());

        // Customer A still sees only their own product
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(emailA, "N/A", Collections.emptyList()));
        List<ProductResponse> listForAFinal = productService.getAllProducts();
        assertEquals(1, listForAFinal.size());
        assertEquals("Exclusive Item of A", listForAFinal.get(0).getName());

        SecurityContextHolder.clearContext();
    }
}

