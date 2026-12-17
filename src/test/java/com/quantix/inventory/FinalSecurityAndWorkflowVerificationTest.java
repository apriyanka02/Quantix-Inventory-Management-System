package com.quantix.inventory;

import com.quantix.inventory.config.DemoAccountSeeder;
import com.quantix.inventory.controller.AuthController;
import com.quantix.inventory.dto.*;
import com.quantix.inventory.entity.Product;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.entity.Warehouse;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.repository.WarehouseRepository;
import com.quantix.inventory.security.DemoReadOnlyInterceptor;
import com.quantix.inventory.service.DashboardService;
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
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class FinalSecurityAndWorkflowVerificationTest {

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

    @Autowired
    private DashboardService dashboardService;

    @Autowired
    private DemoAccountSeeder demoAccountSeeder;

    @Autowired
    private DemoReadOnlyInterceptor demoReadOnlyInterceptor;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    private User registerCustomer(String prefix) {
        long ts = System.currentTimeMillis();
        String email = prefix + "_" + ts + "@finaltest.com";
        RegisterRequest req = new RegisterRequest();
        req.setName(prefix + " Tester");
        req.setEmail(email);
        req.setPassword("Password@123");
        req.setConfirmPassword("Password@123");
        authController.register(req);
        return userRepository.findByEmail(email).orElseThrow();
    }

    private void authenticate(String email) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, "N/A", Collections.emptyList()));
    }

    @Test
    @DisplayName("Scenario 1: Demo login and sample data visibility")
    void testScenario1_DemoLoginAndSampleData() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);

        ResponseEntity<?> loginRes = authController.demoLogin(request, response);
        assertEquals(HttpStatus.OK, loginRes.getStatusCode());

        authenticate(demoEmail);

        // Verify products visible
        List<ProductResponse> products = productService.getAllProducts();
        assertFalse(products.isEmpty(), "Demo user must see sample products");

        // Verify warehouses visible
        List<WarehouseResponse> warehouses = warehouseService.getAllWarehouses();
        assertFalse(warehouses.isEmpty(), "Demo user must see sample warehouses");

        // Verify stock movements visible
        Page<StockMovement> movements = stockMovementService.getMovements(null, null, null, 0, 10);
        assertTrue(movements.getTotalElements() > 0, "Demo user must see sample stock movements");

        // Verify dashboard
        Map<String, Object> dash = dashboardService.getDashboardData();
        assertEquals(false, dash.get("isEmpty"));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 2: New customer registration and empty dashboard")
    void testScenario2_NewCustomerEmptyDashboard() {
        User cust = registerCustomer("clean_dash");
        authenticate(cust.getEmail());

        assertEquals(0, productService.getAllProducts().size(), "New customer must have 0 products");
        assertEquals(0, warehouseService.getAllWarehouses().size(), "New customer must have 0 warehouses");
        assertEquals(0, stockMovementService.getMovements(null, null, null, 0, 10).getTotalElements(), "New customer must have 0 stock movements");

        Map<String, Object> dash = dashboardService.getDashboardData();
        assertEquals(true, dash.get("isEmpty"));
        assertNotNull(dash.get("onboarding"));

        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) dash.get("stats");
        assertEquals(0, stats.get("totalProducts"));
        assertEquals("₹ 0", stats.get("totalRevenue"));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 3: Login and logout lifecycle")
    void testScenario3_LoginAndLogoutLifecycle() {
        User cust = registerCustomer("lifecycle");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);

        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail(cust.getEmail());
        loginReq.setPassword("Password@123");

        ResponseEntity<?> loginRes = authController.login(loginReq, request, response);
        assertEquals(HttpStatus.OK, loginRes.getStatusCode());

        ResponseEntity<?> meRes = authController.getCurrentUser();
        @SuppressWarnings("unchecked")
        Map<String, Object> meBody = (Map<String, Object>) meRes.getBody();
        assertEquals(true, meBody.get("authenticated"));
        assertEquals(cust.getEmail(), meBody.get("email"));

        // Logout
        ResponseEntity<?> logoutRes = authController.logout(request);
        assertEquals(HttpStatus.OK, logoutRes.getStatusCode());
        assertTrue(session.isInvalid());
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        ResponseEntity<?> meAfter = authController.getCurrentUser();
        @SuppressWarnings("unchecked")
        Map<String, Object> meAfterBody = (Map<String, Object>) meAfter.getBody();
        assertEquals(false, meAfterBody.get("authenticated"));
    }

    @Test
    @DisplayName("Scenario 4 & 5: Cross-customer data isolation and direct ID access protection")
    void testScenario4And5_CrossCustomerAccessProtection() {
        User custA = registerCustomer("iso_cust_a");
        User custB = registerCustomer("iso_cust_b");

        // Customer A creates product & warehouse
        authenticate(custA.getEmail());
        ProductResponse prodA = productService.createProduct(ProductRequest.builder()
                .name("Product A Private")
                .sku("SKU-PRIVA")
                .category("Electronics")
                .buyPrice(100.0)
                .sellPrice(150.0)
                .quantity(10)
                .threshold(2)
                .build());

        WarehouseResponse whA = warehouseService.createWarehouse(WarehouseRequest.builder()
                .name("Warehouse A Private")
                .code("WHA-" + System.currentTimeMillis())
                .location("Site A")
                .capacity(5000)
                .used(1000)
                .status("Active")
                .manager("Manager A")
                .build());

        // Customer B logs in: cannot see in lists
        authenticate(custB.getEmail());
        assertEquals(0, productService.getAllProducts().size());
        assertEquals(0, warehouseService.getAllWarehouses().size());

        // Customer B attempts direct GET by ID -> 403 Forbidden
        ResponseStatusException exProdGet = assertThrows(ResponseStatusException.class, () -> {
            productService.getProductById(prodA.getId());
        });
        assertEquals(HttpStatus.FORBIDDEN, exProdGet.getStatusCode());

        ResponseStatusException exWhGet = assertThrows(ResponseStatusException.class, () -> {
            warehouseService.getWarehouseById(whA.getId());
        });
        assertEquals(HttpStatus.FORBIDDEN, exWhGet.getStatusCode());

        // Customer B attempts direct PUT by ID -> 403 Forbidden
        ResponseStatusException exProdPut = assertThrows(ResponseStatusException.class, () -> {
            productService.updateProduct(prodA.getId(), ProductRequest.builder()
                    .name("Hacked").sku("HACK").category("C").buyPrice(1.0).sellPrice(1.0).quantity(1).threshold(1).build());
        });
        assertEquals(HttpStatus.FORBIDDEN, exProdPut.getStatusCode());

        // Customer B attempts direct DELETE by ID -> 403 Forbidden
        ResponseStatusException exProdDel = assertThrows(ResponseStatusException.class, () -> {
            productService.deleteProduct(prodA.getId());
        });
        assertEquals(HttpStatus.FORBIDDEN, exProdDel.getStatusCode());

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 6: Product creation, editing and deletion by owner")
    void testScenario6_ProductCrudWorkflow() {
        User cust = registerCustomer("crud_tester");
        authenticate(cust.getEmail());

        // Create
        ProductResponse created = productService.createProduct(ProductRequest.builder()
                .name("Original Item")
                .sku("SKU-ORIG")
                .category("Electronics")
                .buyPrice(200.0)
                .sellPrice(350.0)
                .quantity(15)
                .threshold(5)
                .build());
        assertNotNull(created.getId());
        assertEquals("Original Item", created.getName());

        // Read
        ProductResponse read = productService.getProductById(created.getId());
        assertEquals(created.getId(), read.getId());

        // Update
        ProductResponse updated = productService.updateProduct(created.getId(), ProductRequest.builder()
                .name("Updated Item Name")
                .sku("SKU-ORIG")
                .category("Electronics")
                .buyPrice(250.0)
                .sellPrice(400.0)
                .quantity(20)
                .threshold(5)
                .build());
        assertEquals("Updated Item Name", updated.getName());
        assertEquals(400.0, updated.getSellPrice());

        // Delete
        productService.deleteProduct(created.getId());
        assertFalse(productRepository.existsById(created.getId()));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 7 & 8: Stock in, stock out, purchase and sales workflows")
    void testScenario7And8_StockMovementsAndWorkflows() {
        User cust = registerCustomer("movement_wf");
        authenticate(cust.getEmail());

        // 1. Stock In (Purchase Workflow)
        StockMovement stockIn = StockMovement.builder()
                .movementType("Stock In")
                .productName("Premium Laptop")
                .sku("SKU-LAP-01")
                .warehouse("Main Hub")
                .quantityIn(50)
                .balance(50)
                .reason("Purchase from Supplier")
                .build();
        StockMovement savedIn = stockMovementService.recordMovement(stockIn);
        assertNotNull(savedIn.getId());
        assertEquals(cust.getId(), savedIn.getUser().getId());

        // 2. Stock Out (Sales Workflow)
        StockMovement stockOut = StockMovement.builder()
                .movementType("Stock Out")
                .productName("Premium Laptop")
                .sku("SKU-LAP-01")
                .warehouse("Main Hub")
                .quantityOut(15)
                .balance(35)
                .reason("Customer Sale #INV-101")
                .build();
        StockMovement savedOut = stockMovementService.recordMovement(stockOut);
        assertNotNull(savedOut.getId());
        assertEquals(cust.getId(), savedOut.getUser().getId());

        // Verify analytics
        Map<String, Object> analytics = stockMovementService.getAnalytics(null, null, null);
        @SuppressWarnings("unchecked")
        Map<String, Object> summary = (Map<String, Object>) analytics.get("typeSummary");
        assertEquals(1, summary.get("Stock In"));
        assertEquals(1, summary.get("Stock Out"));
        assertEquals(2, summary.get("Total"));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 9: Dashboard and report calculations")
    void testScenario9_DashboardAndReportCalculations() {
        User cust = registerCustomer("metrics_tester");
        authenticate(cust.getEmail());

        // Add 2 products: one in stock, one low stock
        productService.createProduct(ProductRequest.builder()
                .name("Item Normal")
                .sku("SKU-NORM")
                .category("Electronics")
                .buyPrice(100.0)
                .sellPrice(150.0)
                .quantity(50)
                .threshold(10)
                .build());

        productService.createProduct(ProductRequest.builder()
                .name("Item Low")
                .sku("SKU-LOW")
                .category("Electronics")
                .buyPrice(200.0)
                .sellPrice(300.0)
                .quantity(3)
                .threshold(10)
                .build());

        // Check Dashboard
        Map<String, Object> dash = dashboardService.getDashboardData();
        assertEquals(false, dash.get("isEmpty"));

        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) dash.get("stats");
        assertEquals(2L, stats.get("totalProducts"));
        // Total valuation = (100 * 50) + (200 * 3) = 5000 + 600 = 5600
        assertEquals("₹ 5,600", stats.get("totalRevenue"));

        @SuppressWarnings("unchecked")
        List<?> alerts = (List<?>) dash.get("lowStockAlerts");
        assertEquals(1, alerts.size(), "Must detect 1 low stock item");

        // Check Product Stats
        Map<String, Object> prodStats = productService.getProductStats();
        assertEquals(2L, prodStats.get("totalProducts"));
        assertEquals(1L, prodStats.get("lowStock"));
        assertEquals(0L, prodStats.get("outOfStock"));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 10: Persistence after application restart & seeder idempotency")
    void testScenario10_PersistenceAndIdempotency() throws Exception {
        long userCount = userRepository.count();
        long productCount = productRepository.count();
        long warehouseCount = warehouseRepository.count();

        // Simulate 2 restarts
        demoAccountSeeder.run();
        demoAccountSeeder.run();

        assertEquals(userCount, userRepository.count());
        assertEquals(productCount, productRepository.count());
        assertEquals(warehouseCount, warehouseRepository.count());
    }

    @Test
    @DisplayName("Scenario 11: Invalid inputs and API errors")
    void testScenario11_InvalidInputsAndErrors() {
        // 1. Password mismatch
        RegisterRequest mismatch = new RegisterRequest();
        mismatch.setName("Mismatch");
        mismatch.setEmail("mismatch_" + System.currentTimeMillis() + "@test.com");
        mismatch.setPassword("Pass123!");
        mismatch.setConfirmPassword("OtherPass!");
        ResponseEntity<?> resMismatch = authController.register(mismatch);
        assertEquals(HttpStatus.BAD_REQUEST, resMismatch.getStatusCode());

        // 2. Duplicate registration
        User existing = registerCustomer("dup_origin");
        RegisterRequest dup = new RegisterRequest();
        dup.setName("Dup");
        dup.setEmail(existing.getEmail());
        dup.setPassword("Pass123!");
        dup.setConfirmPassword("Pass123!");
        ResponseEntity<?> resDup = authController.register(dup);
        assertEquals(HttpStatus.BAD_REQUEST, resDup.getStatusCode());

        // 3. Login with wrong password
        MockHttpServletRequest req = new MockHttpServletRequest();
        MockHttpServletResponse resp = new MockHttpServletResponse();
        LoginRequest wrongLogin = new LoginRequest();
        wrongLogin.setEmail(existing.getEmail());
        wrongLogin.setPassword("WrongPassword!");
        ResponseEntity<?> resWrong = authController.login(wrongLogin, req, resp);
        assertEquals(HttpStatus.UNAUTHORIZED, resWrong.getStatusCode());

        // 4. Non-existent product ID
        authenticate(existing.getEmail());
        ResponseStatusException exNotFound = assertThrows(ResponseStatusException.class, () -> {
            productService.getProductById(99999999L);
        });
        assertEquals(HttpStatus.NOT_FOUND, exNotFound.getStatusCode());

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Scenario 12: Demo account read-only restrictions")
    void testScenario12_DemoReadOnlyRestrictions() throws Exception {
        authenticate(demoEmail);

        // Attempt POST
        MockHttpServletRequest postReq = new MockHttpServletRequest("POST", "/api/products");
        MockHttpServletResponse postResp = new MockHttpServletResponse();
        boolean postAllowed = demoReadOnlyInterceptor.preHandle(postReq, postResp, new Object());
        assertFalse(postAllowed, "POST must be blocked for demo user");
        assertEquals(403, postResp.getStatus());

        // Attempt PUT
        MockHttpServletRequest putReq = new MockHttpServletRequest("PUT", "/api/products/1");
        MockHttpServletResponse putResp = new MockHttpServletResponse();
        boolean putAllowed = demoReadOnlyInterceptor.preHandle(putReq, putResp, new Object());
        assertFalse(putAllowed, "PUT must be blocked for demo user");
        assertEquals(403, putResp.getStatus());

        // Attempt DELETE
        MockHttpServletRequest delReq = new MockHttpServletRequest("DELETE", "/api/products/1");
        MockHttpServletResponse delResp = new MockHttpServletResponse();
        boolean delAllowed = demoReadOnlyInterceptor.preHandle(delReq, delResp, new Object());
        assertFalse(delAllowed, "DELETE must be blocked for demo user");
        assertEquals(403, delResp.getStatus());

        // GET must be allowed
        MockHttpServletRequest getReq = new MockHttpServletRequest("GET", "/api/products");
        MockHttpServletResponse getResp = new MockHttpServletResponse();
        boolean getAllowed = demoReadOnlyInterceptor.preHandle(getReq, getResp, new Object());
        assertTrue(getAllowed, "GET must be allowed for demo user");

        SecurityContextHolder.clearContext();
    }
}

