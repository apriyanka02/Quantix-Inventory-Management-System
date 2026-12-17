package com.quantix.inventory;

import com.quantix.inventory.controller.AuthController;
import com.quantix.inventory.controller.ForecastApiController;
import com.quantix.inventory.controller.NotificationApiController;
import com.quantix.inventory.controller.ReportApiController;
import com.quantix.inventory.dto.NotificationDto;
import com.quantix.inventory.dto.ProductRequest;
import com.quantix.inventory.dto.ProductResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.entity.SaleTransaction;
import com.quantix.inventory.entity.StockMovement;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.NotificationRepository;
import com.quantix.inventory.repository.ProductRepository;
import com.quantix.inventory.repository.SaleRepository;
import com.quantix.inventory.repository.StockMovementRepository;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.security.DemoReadOnlyInterceptor;
import com.quantix.inventory.service.DashboardService;
import com.quantix.inventory.service.NotificationService;
import com.quantix.inventory.service.ProductService;
import com.quantix.inventory.service.SaleService;
import com.quantix.inventory.service.StockMovementService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class CrossModuleAuditVerificationTest {

    @Autowired private AuthController authController;
    @Autowired private UserRepository userRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private SaleRepository saleRepository;
    @Autowired private StockMovementRepository stockMovementRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ProductService productService;
    @Autowired private DashboardService dashboardService;
    @Autowired private SaleService saleService;
    @Autowired private StockMovementService stockMovementService;
    @Autowired private NotificationService notificationService;
    @Autowired private NotificationApiController notificationApiController;
    @Autowired private ReportApiController reportApiController;
    @Autowired private ForecastApiController forecastApiController;
    @Autowired private DemoReadOnlyInterceptor demoReadOnlyInterceptor;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    private final List<User> createdUsers = new ArrayList<>();

    private User registerCustomer(String prefix) {
        String email = prefix + "_" + System.nanoTime() + "@audit-test.com";
        RegisterRequest req = new RegisterRequest();
        req.setName(prefix + " User");
        req.setEmail(email);
        req.setPassword("AuditPass@123");
        req.setConfirmPassword("AuditPass@123");
        authController.register(req);
        User user = userRepository.findByEmail(email).orElseThrow();
        createdUsers.add(user);
        return user;
    }

    private void authenticate(String email) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, "N/A", Collections.emptyList()));
    }

    private ProductResponse createProduct(String name, String sku, int qty, int minStock, String lifecycleStatus) {
        ProductRequest req = new ProductRequest();
        req.setName(name);
        req.setSku(sku);
        req.setCategory("Audit Electronics");
        req.setBuyPrice(1200.0);
        req.setSellPrice(1999.0);
        req.setQuantity(qty);
        req.setThreshold(minStock);
        req.setLifecycleStatus(lifecycleStatus);
        req.setDescription("Audit test product");
        return productService.createProduct(req);
    }

    @AfterEach
    void cleanup() {
        SecurityContextHolder.clearContext();
        for (User u : createdUsers) {
            userRepository.findById(u.getId()).ifPresent(freshUser -> {
                notificationRepository.deleteAll(notificationRepository.findByUser(freshUser));
                saleRepository.deleteAll(saleRepository.findByUser(freshUser));
                stockMovementRepository.deleteAll(stockMovementRepository.findByUser(freshUser));
                productRepository.deleteAll(productRepository.findByUser(freshUser));
                userRepository.delete(freshUser);
            });
        }
        createdUsers.clear();
    }

    @Test
    @DisplayName("1. Single Source of Truth: 6 Inactive products & Active zero-stock consistency across all modules")
    void testSixInactiveProductsAndAvailabilityConsistency() {
        User customerA = registerCustomer("custA_audit");
        authenticate(customerA.getEmail());

        // Create 6 Inactive products with varied stock quantities (including qty > 0, low stock, and 0)
        createProduct("Legacy Monitor", "AUD-IN-1", 40, 10, "Inactive");
        createProduct("Legacy Keyboard", "AUD-IN-2", 25, 10, "Inactive");
        createProduct("Legacy Cable", "AUD-IN-3", 3, 10, "Inactive");
        createProduct("Legacy Mouse", "AUD-IN-4", 0, 5, "Inactive");
        createProduct("Legacy Dock", "AUD-IN-5", 12, 5, "Inactive");
        createProduct("Legacy Hub", "AUD-IN-6", 1, 5, "Inactive");

        // Create 2 Active products: 1 Out of Stock (0 qty must stay Active!), 1 Low Stock (2 <= 5)
        ProductResponse activeZero = createProduct("Active Zero Stock Router", "AUD-ACT-0", 0, 5, "Active");
        ProductResponse activeLow = createProduct("Active Low Stock Switch", "AUD-ACT-LOW", 2, 5, "Active");

        assertEquals("Active", activeZero.getLifecycleStatus(), "0 stock must NOT change lifecycleStatus to Inactive");
        assertEquals("Out of Stock", activeZero.getAvailabilityStatus());
        assertEquals("Active", activeLow.getLifecycleStatus());
        assertEquals("Low Stock", activeLow.getAvailabilityStatus());

        // Verify ProductService list & stats
        List<ProductResponse> allProducts = productService.getAllProducts();
        assertEquals(8, allProducts.size());
        long inactiveCount = allProducts.stream().filter(p -> "Inactive".equals(p.getLifecycleStatus())).count();
        long activeCount = allProducts.stream().filter(p -> "Active".equals(p.getLifecycleStatus())).count();
        assertEquals(6, inactiveCount);
        assertEquals(2, activeCount);

        Map<String, Object> stats = productService.getProductStats();
        assertEquals(8L, ((Number) stats.get("totalProducts")).longValue());
        assertEquals(2L, ((Number) stats.get("activeProducts")).longValue(), "Active count includes Active 0-stock item");
        assertEquals(6L, ((Number) stats.get("inactiveProducts")).longValue(), "Inactive count must match 6");
        assertEquals(1L, ((Number) stats.get("lowStock")).longValue(), "Only Active low stock item counts");
        assertEquals(1L, ((Number) stats.get("outOfStock")).longValue(), "Only Active out-of-stock item counts");

        // Verify Dashboard excludes all 6 Inactive products from lowStockAlerts & aiForecast
        Map<String, Object> dash = dashboardService.getDashboardData();
        @SuppressWarnings("unchecked")
        Map<String, Object> dashStats = (Map<String, Object>) dash.get("stats");
        assertEquals(8, ((Number) dashStats.get("totalProducts")).intValue());
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> lowStockAlerts = (List<Map<String, Object>>) dash.get("lowStockAlerts");
        assertEquals(2, lowStockAlerts.size(), "Dashboard lowStockAlerts must only include the 2 Active alerts");
        for (Map<String, Object> alert : lowStockAlerts) {
            String prodName = String.valueOf(alert.get("product"));
            assertFalse(prodName.startsWith("Legacy"), "Inactive product leaked into dashboard alerts: " + prodName);
        }

        // Verify Reports preserves lifecycleStatus & availabilityStatus consistently and excludes Inactive from lowStockCount
        ResponseEntity<Map<String, Object>> reportResp = reportApiController.getReportAnalytics();
        assertNotNull(reportResp.getBody());
        @SuppressWarnings("unchecked")
        Map<String, Object> reportKpis = (Map<String, Object>) reportResp.getBody().get("kpis");
        assertEquals(2L, ((Number) reportKpis.get("lowStockCount")).longValue(), "Reports lowStockCount must exclude Inactive products");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> topProducts = (List<Map<String, Object>>) reportResp.getBody().get("topProducts");
        for (Map<String, Object> tp : topProducts) {
            String name = String.valueOf(tp.get("name"));
            if (name.startsWith("Legacy")) {
                assertEquals("Inactive", tp.get("lifecycleStatus"), "Inactive product must remain Inactive in Reports");
            }
        }

        // Verify Forecasting excludes all 6 Inactive products
        ResponseEntity<Map<String, Object>> forecastResp = forecastApiController.getForecast();
        assertNotNull(forecastResp.getBody());
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> restockList = (List<Map<String, Object>>) forecastResp.getBody().get("restockProducts");
        assertEquals(2, restockList.size(), "Forecasting must only include the 2 Active products");
        assertTrue(restockList.stream().noneMatch(r -> String.valueOf(r.get("name")).startsWith("Legacy")));

        // Verify Sales blocks selling an Inactive product even when it has 40 units in stock
        SaleTransaction blockedSale = SaleTransaction.builder()
                .invoiceNumber("INV-AUD-BLOCK")
                .customerName("Test Buyer")
                .productName("Legacy Monitor")
                .quantity(1)
                .totalAmount(1999.0)
                .build();
        ResponseStatusException saleEx = assertThrows(ResponseStatusException.class,
                () -> saleService.createSale(blockedSale));
        assertEquals(HttpStatus.BAD_REQUEST, saleEx.getStatusCode());

        // Verify Notifications only creates stock alerts for Active items (never Inactive) + 1 Welcome
        List<NotificationDto> notifs = notificationService.getAllNotifications();
        assertTrue(notifs.stream().noneMatch(n -> n.getDescription() != null && n.getDescription().contains("Legacy")),
                "Notifications must NOT alert on Inactive products");
        assertTrue(notifs.stream().anyMatch(n -> n.getDescription() != null && n.getDescription().contains("Active Zero Stock Router")));
        assertTrue(notifs.stream().anyMatch(n -> n.getDescription() != null && n.getDescription().contains("Active Low Stock Switch")));
    }

    @Test
    @DisplayName("2. Notifications Consistency, Duplicate Prevention, Persistent Read/Dismiss & Isolation")
    void testNotificationsConsistencyAndIsolation() {
        User custA = registerCustomer("notifA");
        User custB = registerCustomer("notifB");

        authenticate(custA.getEmail());
        List<NotificationDto> emptyFetch = notificationService.getAllNotifications();
        assertEquals(1, emptyFetch.size(), "Empty workspace initially shows 1 Welcome notification");

        createProduct("Sensor Unit", "SNS-AUD-1", 1, 5, "Active");

        List<NotificationDto> firstFetch = notificationService.getAllNotifications();
        long initialCount = firstFetch.size();
        assertEquals(2, initialCount, "Expected Welcome + Low Stock notification");
        assertEquals(1L, notificationService.getUnreadCount(), "Welcome auto-marks read once product is added; 1 unread stock alert");

        // Calling getAllNotifications repeatedly must NOT duplicate notifications
        List<NotificationDto> secondFetch = notificationService.getAllNotifications();
        assertEquals(initialCount, secondFetch.size(), "Repeated sync must not create duplicate notifications");

        // Mark stock alert as read -> persists across fetches
        NotificationDto stockAlert = secondFetch.stream()
                .filter(n -> n.getDescription() != null && n.getDescription().contains("Sensor Unit"))
                .findFirst()
                .orElseThrow();
        notificationService.markAsRead(stockAlert.getId());
        assertEquals(0L, notificationService.getUnreadCount(), "Unread count must decrement persistently to 0");

        List<NotificationDto> afterRead = notificationService.getAllNotifications();
        assertFalse(afterRead.stream().filter(n -> n.getId().equals(stockAlert.getId())).findFirst().orElseThrow().isUnread());

        // Ownership enforcement: Customer B cannot mark/delete Customer A's notification
        authenticate(custB.getEmail());
        ResponseStatusException readForbidden = assertThrows(ResponseStatusException.class,
                () -> notificationApiController.markAsRead(stockAlert.getId()));
        assertEquals(HttpStatus.FORBIDDEN, readForbidden.getStatusCode());
        ResponseStatusException delForbidden = assertThrows(ResponseStatusException.class,
                () -> notificationApiController.deleteNotification(stockAlert.getId()));
        assertEquals(HttpStatus.FORBIDDEN, delForbidden.getStatusCode());

        // Empty workspace notifications check for Customer B
        List<NotificationDto> custBNotifs = notificationService.getAllNotifications();
        assertEquals(1, custBNotifs.size(), "New empty customer sees only Welcome notification");
        assertTrue(custBNotifs.get(0).getTitle().contains("Welcome"));

        // Customer A dismisses notification -> does NOT reappear after subsequent sync
        authenticate(custA.getEmail());
        notificationService.deleteNotification(stockAlert.getId());
        List<NotificationDto> afterDismiss = notificationService.getAllNotifications();
        assertTrue(afterDismiss.stream().noneMatch(n -> n.getId().equals(stockAlert.getId())),
                "Dismissed alert must stay dismissed on reload/resync");

        // Add another low stock alert, then restock product above minStock -> alert auto-dismisses cleanly
        ProductResponse prod2 = createProduct("Restock Item", "RST-AUD-2", 0, 5, "Active");
        List<NotificationDto> beforeRestock = notificationService.getAllNotifications();
        assertTrue(beforeRestock.stream().anyMatch(n -> n.getDescription() != null && n.getDescription().contains("Restock Item")));

        ProductRequest updateReq = new ProductRequest();
        updateReq.setName("Restock Item");
        updateReq.setSku("RST-AUD-2");
        updateReq.setCategory("Audit Electronics");
        updateReq.setBuyPrice(300.0);
        updateReq.setSellPrice(500.0);
        updateReq.setQuantity(20);
        updateReq.setThreshold(5);
        updateReq.setLifecycleStatus("Active");
        productService.updateProduct(prod2.getId(), updateReq);

        List<NotificationDto> afterRestock = notificationService.getAllNotifications();
        assertTrue(afterRestock.stream().noneMatch(n -> n.getDescription() != null && n.getDescription().contains("Restock Item")),
                "Resolved stock alert must auto-dismiss after restock");
    }

    @Test
    @DisplayName("3. Empty Customer Zero Metrics & Demo Read-Only Notification Protection")
    void testEmptyCustomerZeroMetricsAndDemoReadOnly() throws Exception {
        User emptyCust = registerCustomer("emptyCust");
        authenticate(emptyCust.getEmail());

        Map<String, Object> stats = productService.getProductStats();
        assertEquals(0L, ((Number) stats.get("totalProducts")).longValue());
        assertEquals(0L, ((Number) stats.get("activeProducts")).longValue());
        assertEquals(0L, ((Number) stats.get("inactiveProducts")).longValue());

        Map<String, Object> dash = dashboardService.getDashboardData();
        assertEquals(Boolean.TRUE, dash.get("isEmpty"));
        @SuppressWarnings("unchecked")
        Map<String, Object> emptyDashStats = (Map<String, Object>) dash.get("stats");
        assertEquals(0, ((Number) emptyDashStats.get("totalProducts")).intValue());

        ResponseEntity<Map<String, Object>> report = reportApiController.getReportAnalytics();
        assertEquals(Boolean.TRUE, report.getBody().get("isEmpty"));

        ResponseEntity<Map<String, Object>> forecast = forecastApiController.getForecast();
        assertEquals(Boolean.TRUE, forecast.getBody().get("isEmpty"));

        // Verify Demo account has real notifications and PUT/DELETE remains blocked (403)
        authenticate(demoEmail);
        List<NotificationDto> demoNotifs = notificationService.getAllNotifications();
        assertFalse(demoNotifs.isEmpty(), "Demo workspace should expose notifications from Demo records");

        MockHttpServletRequest putReq = new MockHttpServletRequest("PUT", "/api/notifications/read-all");
        MockHttpServletResponse putResp = new MockHttpServletResponse();
        boolean allowed = demoReadOnlyInterceptor.preHandle(putReq, putResp, new Object());
        assertFalse(allowed, "Demo account must stay read-only on /api/notifications/read-all");
        assertEquals(403, putResp.getStatus());
    }

    @Test
    @DisplayName("4. Inventory/Stock Reserved & Damaged, Movement Update, and Report Preference Filtering")
    void testInventoryStockMovementUpdateAndReportFiltering() {
        User cust = registerCustomer("rep_edit_cust");
        authenticate(cust.getEmail());

        ProductRequest req = new ProductRequest();
        req.setName("Router X1");
        req.setSku("RTX-100");
        req.setCategory("Networking");
        req.setBuyPrice(1000.0);
        req.setSellPrice(1500.0);
        req.setQuantity(20);
        req.setThreshold(5);
        req.setWarehouse("Warehouse B");
        req.setReserved(3);
        req.setDamaged(2);
        req.setLifecycleStatus("Active");
        ProductResponse created = productService.createProduct(req);
        assertEquals("Warehouse B", created.getWarehouse());
        assertEquals(3, created.getReserved());
        assertEquals(2, created.getDamaged());

        // Partial update preserving warehouse/reserved/damaged when omitted, then explicit update
        ProductRequest editReq = new ProductRequest();
        editReq.setName("Router X1 Pro");
        editReq.setSku("RTX-100");
        editReq.setQuantity(25);
        editReq.setReserved(4);
        editReq.setDamaged(1);
        editReq.setWarehouse("Warehouse C");
        ProductResponse updated = productService.updateProduct(created.getId(), editReq);
        assertEquals("Warehouse C", updated.getWarehouse());
        assertEquals(25, updated.getQuantity());
        assertEquals(4, updated.getReserved());
        assertEquals(1, updated.getDamaged());

        // Record & update Stock Movement and verify balance adjustment
        StockMovement sm = stockMovementService.recordMovement(StockMovement.builder()
                .movementType("Stock In")
                .productName("Router X1 Pro")
                .sku("RTX-100")
                .warehouse("Warehouse C")
                .quantityIn(5)
                .quantityOut(0)
                .reason("Initial receipt")
                .build());
        assertEquals(30, sm.getBalance());

        StockMovement smEdit = StockMovement.builder()
                .movementType("Stock In")
                .productName("Router X1 Pro")
                .sku("RTX-100")
                .warehouse("Main Warehouse")
                .quantityIn(8)
                .quantityOut(0)
                .reason("Corrected count")
                .build();
        StockMovement updatedSm = stockMovementService.updateMovement(sm.getId(), smEdit);
        assertEquals("Main Warehouse", updatedSm.getWarehouse());
        assertEquals("Corrected count", updatedSm.getReason());
        assertEquals(33, productService.getProductById(created.getId()).getQuantity());

        // Create sales across channels and date ranges and verify ReportApiController filtering
        saleService.createSale(SaleTransaction.builder()
                .invoiceNumber("INV-2026-R1")
                .customerName("Retail Buyer")
                .saleDate("2026-12-10")
                .salesChannel("Retail")
                .productName("Router X1 Pro")
                .quantity(2)
                .totalAmount(3000.0)
                .paymentStatus("Paid")
                .build());
        saleService.createSale(SaleTransaction.builder()
                .invoiceNumber("INV-2026-W1")
                .customerName("Wholesale Buyer")
                .saleDate("2026-11-15")
                .salesChannel("Wholesale")
                .productName("Router X1 Pro")
                .quantity(3)
                .totalAmount(4500.0)
                .paymentStatus("Paid")
                .build());

        Map<String, Object> retailOnly = reportApiController.getReportAnalytics(null, null, "retail").getBody();
        @SuppressWarnings("unchecked")
        Map<String, Object> retailKpis = (Map<String, Object>) retailOnly.get("kpis");
        assertEquals(1, ((Number) retailKpis.get("totalOrders")).intValue());
        assertEquals(3000.0, ((Number) retailKpis.get("rawSales")).doubleValue(), 0.01);

        Map<String, Object> decOnly = reportApiController.getReportAnalytics("2026-12-01", "2026-12-31", "all").getBody();
        @SuppressWarnings("unchecked")
        Map<String, Object> decKpis = (Map<String, Object>) decOnly.get("kpis");
        assertEquals(1, ((Number) decKpis.get("totalOrders")).intValue());
        assertEquals(3000.0, ((Number) decKpis.get("rawSales")).doubleValue(), 0.01);
    }
}
