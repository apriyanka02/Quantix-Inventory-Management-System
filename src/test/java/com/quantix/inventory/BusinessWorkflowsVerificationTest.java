package com.quantix.inventory;

import com.quantix.inventory.controller.*;
import com.quantix.inventory.dto.*;
import com.quantix.inventory.entity.*;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
public class BusinessWorkflowsVerificationTest {

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @Autowired
    private AuthController authController;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductService productService;

    @Autowired
    private WarehouseService warehouseService;

    @Autowired
    private StockMovementService stockMovementService;

    @Autowired
    private CategoryService categoryService;

    @Autowired
    private BrandService brandService;

    @Autowired
    private SupplierService supplierService;

    @Autowired
    private PurchaseOrderService purchaseOrderService;

    @Autowired
    private SaleService saleService;

    @Autowired
    private StockTransferService stockTransferService;

    @Autowired
    private AdjustmentService adjustmentService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private ReportApiController reportApiController;

    @Autowired
    private ForecastApiController forecastApiController;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .apply(springSecurity())
                .build();
        SecurityContextHolder.clearContext();
    }

    private User registerCustomer(String prefix) {
        String email = prefix + "_" + System.nanoTime() + "@quantixtest.com";
        RegisterRequest req = new RegisterRequest();
        req.setName(prefix + " Customer");
        req.setEmail(email);
        req.setPassword("SecurePass@2026");
        req.setConfirmPassword("SecurePass@2026");
        authController.register(req);
        return userRepository.findByEmail(email).orElseThrow();
    }

    private void authenticate(String email) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, "N/A", Collections.emptyList()));
    }

    @Test
    @DisplayName("Landing Page: Public '/' and '/index.html' accessible without login; protected endpoints require auth")
    void testPublicLandingPageAndAuthProtection() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl("/index.html"));

        mockMvc.perform(get("/index.html"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/products"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login.html"));
    }

    @Test
    @DisplayName("Workflow A: Product CRUD, Category/Brand assignment, and Duplicate SKU validation")
    void testProductWorkflowAndDuplicateSku() {
        User customer = registerCustomer("prodwf");
        authenticate(customer.getEmail());

        Category cat = categoryService.createCategory(Category.builder().name("Peripherals").status("Active").build());
        Brand brand = brandService.createBrand(Brand.builder().name("LogiTech").status("Active").build());
        assertNotNull(cat.getId());
        assertNotNull(brand.getId());

        ProductResponse created = productService.createProduct(ProductRequest.builder()
                .name("Ergonomic Mouse")
                .sku("SKU-ERGO-100")
                .category("Peripherals")
                .buyPrice(500.0)
                .sellPrice(900.0)
                .quantity(20)
                .threshold(5)
                .build());
        assertNotNull(created.getId());
        assertEquals(20, created.getQuantity());

        // Duplicate SKU must be rejected
        ResponseStatusException dupEx = assertThrows(ResponseStatusException.class, () ->
                productService.createProduct(ProductRequest.builder()
                        .name("Duplicate Mouse")
                        .sku("SKU-ERGO-100")
                        .category("Peripherals")
                        .buyPrice(400.0)
                        .sellPrice(800.0)
                        .quantity(10)
                        .threshold(2)
                        .build()));
        assertEquals(400, dupEx.getStatusCode().value());

        // Edit product
        ProductResponse updated = productService.updateProduct(created.getId(), ProductRequest.builder()
                .name("Ergonomic Mouse Pro")
                .sku("SKU-ERGO-100")
                .category("Peripherals")
                .buyPrice(550.0)
                .sellPrice(999.0)
                .quantity(25)
                .threshold(5)
                .build());
        assertEquals("Ergonomic Mouse Pro", updated.getName());
        assertEquals(25, updated.getQuantity());

        // Delete product
        productService.deleteProduct(created.getId());
        assertTrue(productService.getAllProducts().isEmpty());
    }

    @Test
    @DisplayName("Workflow B: Stock In, Stock Out, and Insufficient Stock validation")
    void testStockWorkflow() {
        User customer = registerCustomer("stockwf");
        authenticate(customer.getEmail());

        ProductResponse prod = productService.createProduct(ProductRequest.builder()
                .name("Mechanical Switch Pack")
                .sku("SKU-SW-01")
                .category("Parts")
                .buyPrice(200.0)
                .sellPrice(400.0)
                .quantity(10)
                .threshold(3)
                .build());

        // Stock In +15 -> 25
        StockMovement inMove = stockMovementService.recordMovement(StockMovement.builder()
                .movementType("Stock In")
                .productName("Mechanical Switch Pack")
                .sku("SKU-SW-01")
                .quantityIn(15)
                .quantityOut(0)
                .warehouse("Main Warehouse")
                .reason("Restock")
                .build());
        assertEquals(25, inMove.getBalance());
        assertEquals(25, productService.getProductById(prod.getId()).getQuantity());

        // Insufficient Stock Out (30 > 25) -> 400 BAD_REQUEST
        ResponseStatusException insuffEx = assertThrows(ResponseStatusException.class, () ->
                stockMovementService.recordMovement(StockMovement.builder()
                        .movementType("Stock Out")
                        .productName("Mechanical Switch Pack")
                        .sku("SKU-SW-01")
                        .quantityIn(0)
                        .quantityOut(30)
                        .warehouse("Main Warehouse")
                        .reason("Large Sale")
                        .build()));
        assertEquals(400, insuffEx.getStatusCode().value());
        assertEquals(25, productService.getProductById(prod.getId()).getQuantity());

        // Valid Stock Out -5 -> 20
        StockMovement outMove = stockMovementService.recordMovement(StockMovement.builder()
                .movementType("Stock Out")
                .productName("Mechanical Switch Pack")
                .sku("SKU-SW-01")
                .quantityIn(0)
                .quantityOut(5)
                .warehouse("Main Warehouse")
                .reason("Sale")
                .build());
        assertEquals(20, outMove.getBalance());
        assertEquals(20, productService.getProductById(prod.getId()).getQuantity());
    }

    @Test
    @DisplayName("Workflow C: Purchase Order stock added only on Received transition, no duplicate addition")
    void testPurchaseOrderWorkflow() {
        User customer = registerCustomer("powf");
        authenticate(customer.getEmail());

        ProductResponse prod = productService.createProduct(ProductRequest.builder()
                .name("4K Webcam")
                .sku("SKU-CAM-01")
                .category("Electronics")
                .buyPrice(1500.0)
                .sellPrice(2500.0)
                .quantity(10)
                .threshold(5)
                .build());

        // Create Pending PO -> stock remains 10
        PurchaseOrder po = purchaseOrderService.createOrder(PurchaseOrder.builder()
                .poNumber("PO-TEST-001")
                .supplier("Optics Vendor")
                .orderDate("2026-12-13")
                .expectedDelivery("2026-12-20")
                .itemsCount(1)
                .totalAmount(15000.0)
                .status("Pending")
                .productName("4K Webcam")
                .quantity(10)
                .warehouse("Main Warehouse")
                .build());
        assertEquals(10, productService.getProductById(prod.getId()).getQuantity());

        // Transition Pending -> Received -> stock becomes 20
        PurchaseOrder received = purchaseOrderService.updateStatus(po.getId(), "Received");
        assertEquals("Received", received.getStatus());
        assertEquals(20, productService.getProductById(prod.getId()).getQuantity());

        // Repeated status update to Received -> must NOT add stock again
        purchaseOrderService.updateStatus(po.getId(), "Received");
        assertEquals(20, productService.getProductById(prod.getId()).getQuantity());
    }

    @Test
    @DisplayName("Workflow D, F, G: Sales validation, stock deduction, Reports & Forecasting & Low-Stock Notifications")
    void testSalesReportsForecastAndNotificationsWorkflow() {
        User customer = registerCustomer("saleswf");
        authenticate(customer.getEmail());

        // Initially empty customer reports & forecasting & welcome notification
        Map<String, Object> emptyReport = reportApiController.getReportAnalytics().getBody();
        assertNotNull(emptyReport);
        assertEquals(true, emptyReport.get("isEmpty"));

        Map<String, Object> emptyForecast = forecastApiController.getForecast().getBody();
        assertNotNull(emptyForecast);
        assertEquals(true, emptyForecast.get("isEmpty"));

        List<NotificationDto> initNotifs = notificationService.getAllNotifications();
        assertEquals(1, initNotifs.size());
        assertEquals("Welcome to Quantix", initNotifs.get(0).getTitle());

        // Add product with qty 12, threshold 5
        ProductResponse prod = productService.createProduct(ProductRequest.builder()
                .name("Studio Mic")
                .sku("SKU-MIC-01")
                .category("Audio")
                .buyPrice(1000.0)
                .sellPrice(2000.0)
                .quantity(12)
                .threshold(5)
                .build());

        // Attempt sale exceeding stock (15 > 12) -> 400
        ResponseStatusException overSell = assertThrows(ResponseStatusException.class, () ->
                saleService.createSale(SaleTransaction.builder()
                        .invoiceNumber("INV-OVER-1")
                        .customerName("Buyer A")
                        .saleDate("2026-12-13")
                        .totalAmount(30000.0)
                        .paymentStatus("Paid")
                        .salesChannel("Retail")
                        .productName("Studio Mic")
                        .quantity(15)
                        .build()));
        assertEquals(400, overSell.getStatusCode().value());

        // Valid sale of 8 units -> remaining stock = 4 (<= threshold 5, triggers low stock!)
        SaleTransaction sale = saleService.createSale(SaleTransaction.builder()
                .invoiceNumber("INV-OK-1")
                .customerName("Buyer A")
                .saleDate("2026-12-13")
                .totalAmount(16000.0)
                .paymentStatus("Paid")
                .salesChannel("Retail")
                .productName("Studio Mic")
                .quantity(8)
                .build());
        assertNotNull(sale.getId());
        assertEquals(4, productService.getProductById(prod.getId()).getQuantity());

        // Reports reflect actual sale: revenue = 16000, profit = (2000-1000)*8 = 8000, orders = 1
        Map<String, Object> report = reportApiController.getReportAnalytics().getBody();
        assertNotNull(report);
        assertEquals(false, report.get("isEmpty"));
        @SuppressWarnings("unchecked")
        Map<String, Object> kpis = (Map<String, Object>) report.get("kpis");
        assertEquals(16000.0, (Double) kpis.get("rawSales"), 0.01);
        assertEquals(8000.0, (Double) kpis.get("rawProfit"), 0.01);
        assertEquals(1, kpis.get("totalOrders"));

        // Forecasting reflects sales history + low-stock risk
        Map<String, Object> forecast = forecastApiController.getForecast().getBody();
        assertNotNull(forecast);
        assertEquals(false, forecast.get("isEmpty"));
        assertEquals(true, forecast.get("hasSalesHistory"));

        // Notifications reflect Low Stock Alert for Studio Mic
        List<NotificationDto> alerts = notificationService.getAllNotifications();
        assertTrue(alerts.stream().anyMatch(n -> n.getTitle().equals("Low Stock Alert") && n.getDescription().contains("Studio Mic")));
    }

    @Test
    @DisplayName("Workflow E: Warehouse Transfers update quantities, block negative stock & duplicates")
    void testTransferWorkflow() {
        User customer = registerCustomer("trfwf");
        authenticate(customer.getEmail());

        WarehouseResponse src = warehouseService.createWarehouse(WarehouseRequest.builder()
                .name("Hub North").code("WH-N").location("Delhi").capacity(500).used(100).status("Active").manager("A").build());
        WarehouseResponse dst = warehouseService.createWarehouse(WarehouseRequest.builder()
                .name("Hub South").code("WH-S").location("Bangalore").capacity(500).used(50).status("Active").manager("B").build());

        // Transfer > available warehouse stock (150 > 100) -> 400
        ResponseStatusException negEx = assertThrows(ResponseStatusException.class, () ->
                stockTransferService.createTransfer(StockTransfer.builder()
                        .transferNumber("TRF-001")
                        .sourceWarehouse("Hub North")
                        .destinationWarehouse("Hub South")
                        .productName("Batch Items")
                        .quantity(150)
                        .status("Completed")
                        .transferDate("2026-12-13")
                        .build()));
        assertEquals(400, negEx.getStatusCode().value());

        // Valid transfer of 40 -> Hub North = 60, Hub South = 90
        StockTransfer okTransfer = stockTransferService.createTransfer(StockTransfer.builder()
                .transferNumber("TRF-001")
                .sourceWarehouse("Hub North")
                .destinationWarehouse("Hub South")
                .productName("Batch Items")
                .quantity(40)
                .status("Completed")
                .transferDate("2026-12-13")
                .build());
        assertNotNull(okTransfer.getId());
        assertEquals(60, warehouseService.getWarehouseById(src.getId()).getUsed());
        assertEquals(90, warehouseService.getWarehouseById(dst.getId()).getUsed());

        // Duplicate transfer number -> 400
        ResponseStatusException dupTransferEx = assertThrows(ResponseStatusException.class, () ->
                stockTransferService.createTransfer(StockTransfer.builder()
                        .transferNumber("TRF-001")
                        .sourceWarehouse("Hub North")
                        .destinationWarehouse("Hub South")
                        .productName("Batch Items")
                        .quantity(10)
                        .status("Completed")
                        .transferDate("2026-12-13")
                        .build()));
        assertEquals(400, dupTransferEx.getStatusCode().value());
    }

    @Test
    @DisplayName("Security: Cross-customer IDOR blocked (403) across all modules & Demo Read-Only blocked (403)")
    void testCrossUserIsolationAndDemoReadOnly() throws Exception {
        User customerA = registerCustomer("custA");
        User customerB = registerCustomer("custB");

        authenticate(customerA.getEmail());
        Category catA = categoryService.createCategory(Category.builder().name("CatA").status("Active").build());
        Brand brandA = brandService.createBrand(Brand.builder().name("BrandA").status("Active").build());
        Supplier supA = supplierService.createSupplier(Supplier.builder().name("SupA").status("Active").build());
        PurchaseOrder poA = purchaseOrderService.createOrder(PurchaseOrder.builder()
                .poNumber("PO-A1").supplier("SupA").orderDate("2026-12-13").itemsCount(1).totalAmount(100.0).status("Pending").build());
        SaleTransaction saleA = saleService.createSale(SaleTransaction.builder()
                .invoiceNumber("INV-A1").customerName("CustA").saleDate("2026-12-13").totalAmount(100.0).paymentStatus("Paid").salesChannel("Retail").build());
        Adjustment adjA = adjustmentService.createAdjustment(Adjustment.builder()
                .adjustmentNumber("ADJ-A1").productName("ItemA").warehouse("Main").quantity(5).reason("Count").status("Completed").adjustmentDate("2026-12-13").build());

        // Authenticate as Customer B and try to access Customer A's IDs -> all must throw 403 FORBIDDEN
        authenticate(customerB.getEmail());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> categoryService.getCategoryById(catA.getId())).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> brandService.getBrandById(brandA.getId())).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> supplierService.getSupplierById(supA.getId())).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> purchaseOrderService.getOrderById(poA.getId())).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> saleService.getSaleById(saleA.getId())).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> adjustmentService.getAdjustmentById(adjA.getId())).getStatusCode().value());

        // Demo read-only HTTP interceptor check
        mockMvc.perform(post("/api/categories")
                        .with(user(demoEmail))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"DemoBlocked\",\"status\":\"Active\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/brands")
                        .with(user(demoEmail))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"DemoBlockedBrand\",\"status\":\"Active\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/sales")
                        .with(user(demoEmail))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"invoiceNumber\":\"INV-DEMO\",\"customerName\":\"X\",\"saleDate\":\"2026-12-13\",\"totalAmount\":10,\"paymentStatus\":\"Paid\",\"salesChannel\":\"Retail\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HTTP JSON Serialization & Isolation: Every module endpoint returns valid JSON for Demo & empty for New Customer")
    void testHttpJsonSerializationAndWorkspaceEndpoints() throws Exception {
        User newCustomer = registerCustomer("httpcust");

        // 1. Demo sees non-empty JSON across all endpoints with no Lazy proxy serialization errors
        String[] endpoints = {
                "/api/products", "/api/warehouses", "/api/categories", "/api/brands",
                "/api/suppliers", "/api/purchase-orders", "/api/sales",
                "/api/stock-transfers", "/api/adjustments", "/api/stock-movements",
                "/api/reports/analytics", "/api/forecasting", "/api/notifications"
        };

        for (String endpoint : endpoints) {
            mockMvc.perform(get(endpoint).with(user(demoEmail)))
                    .andExpect(status().isOk())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON));
        }

        // 2. New customer sees empty arrays / isEmpty: true across all business endpoints
        mockMvc.perform(get("/api/products").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/categories").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/brands").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/suppliers").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/purchase-orders").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/sales").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/stock-transfers").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/adjustments").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
        mockMvc.perform(get("/api/reports/analytics").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isEmpty").value(true));
        mockMvc.perform(get("/api/forecasting").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isEmpty").value(true));
        mockMvc.perform(get("/api/notifications").with(user(newCustomer.getEmail())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Welcome to Quantix"));
    }
}

