package com.quantix.inventory;

import com.quantix.inventory.dto.ProductRequest;
import com.quantix.inventory.dto.ProductResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.AdjustmentRepository;
import com.quantix.inventory.repository.PurchaseOrderRepository;
import com.quantix.inventory.repository.SaleRepository;
import com.quantix.inventory.repository.StockTransferRepository;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.service.AuthService;
import com.quantix.inventory.service.DashboardService;
import com.quantix.inventory.service.ProductService;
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

import java.util.Collections;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
public class Stage2FunctionalityAndConstraintsTest {

    @Autowired private WebApplicationContext context;
    @Autowired private AuthService authService;
    @Autowired private UserRepository userRepository;
    @Autowired private ProductService productService;
    @Autowired private DashboardService dashboardService;
    @Autowired private AdjustmentRepository adjustmentRepository;
    @Autowired private StockTransferRepository stockTransferRepository;
    @Autowired private SaleRepository saleRepository;
    @Autowired private PurchaseOrderRepository purchaseOrderRepository;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    private User registerCustomer(String prefix) {
        String email = prefix + "_" + System.nanoTime() + "@stage2-test.com";
        RegisterRequest req = new RegisterRequest();
        req.setName(prefix + " Name");
        req.setEmail(email);
        req.setPassword("Stage2Pass!");
        req.setConfirmPassword("Stage2Pass!");
        return authService.registerUser(req);
    }

    private void authenticate(String email) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, "N/A", Collections.emptyList()));
    }

    @Test
    @DisplayName("1. Composite (user_id, code) and (user_id, reference_no) allow same codes across workspaces but reject intra-workspace duplicates")
    void testCompositeWorkspaceUniqueness() throws Exception {
        User custA = registerCustomer("comp_a");
        User custB = registerCustomer("comp_b");

        String whPayload = "{\"name\":\"Hub\",\"code\":\"WH-SHARED\",\"location\":\"Pune\",\"capacity\":1000,\"used\":100,\"status\":\"Active\",\"manager\":\"Alex\"}";
        mockMvc.perform(post("/api/warehouses").with(user(custA.getEmail()))
                .contentType(MediaType.APPLICATION_JSON).content(whPayload))
                .andExpect(status().isOk());

        // Same code in Customer B succeeds!
        mockMvc.perform(post("/api/warehouses").with(user(custB.getEmail()))
                .contentType(MediaType.APPLICATION_JSON).content(whPayload))
                .andExpect(status().isOk());

        // Duplicate code inside Customer A rejected cleanly!
        mockMvc.perform(post("/api/warehouses").with(user(custA.getEmail()))
                .contentType(MediaType.APPLICATION_JSON).content(whPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("WH-SHARED")));

        String movePayload = "{\"movementType\":\"Stock In\",\"productName\":\"Item X\",\"sku\":\"SKU-X\",\"referenceNo\":\"REF-SHARED-1\",\"warehouse\":\"Hub\",\"quantityIn\":10,\"quantityOut\":0}";
        mockMvc.perform(post("/api/stock-movements").with(user(custA.getEmail()))
                .contentType(MediaType.APPLICATION_JSON).content(movePayload))
                .andExpect(status().isOk());

        // Same referenceNo in Customer B succeeds!
        mockMvc.perform(post("/api/stock-movements").with(user(custB.getEmail()))
                .contentType(MediaType.APPLICATION_JSON).content(movePayload))
                .andExpect(status().isOk());

        // Duplicate referenceNo inside Customer A rejected cleanly!
        mockMvc.perform(post("/api/stock-movements").with(user(custA.getEmail()))
                .contentType(MediaType.APPLICATION_JSON).content(movePayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("REF-SHARED-1")));
    }

    @Test
    @DisplayName("2. Persistent Edit & Delete for Adjustments, Stock Transfers, Sales + Ownership Checks")
    void testPersistentEditDeleteAndIsolation() throws Exception {
        User custA = registerCustomer("crud_a");
        User custB = registerCustomer("crud_b");

        authenticate(custA.getEmail());
        ProductResponse prod = productService.createProduct(ProductRequest.builder()
                .name("Router AX").sku("SKU-RTR").category("Networking")
                .buyPrice(2000.0).sellPrice(3500.0).quantity(20).threshold(5).build());

        // Seed 2 warehouses for Customer A
        mockMvc.perform(post("/api/warehouses").with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"WH1\",\"code\":\"W1\",\"location\":\"BLR\",\"capacity\":500,\"used\":100,\"status\":\"Active\",\"manager\":\"A\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/warehouses").with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"WH2\",\"code\":\"W2\",\"location\":\"HYD\",\"capacity\":500,\"used\":50,\"status\":\"Active\",\"manager\":\"B\"}"))
                .andExpect(status().isOk());

        // Adjustment: Create (+5 -> qty 25) -> Edit (+10 -> qty 30) -> Cross-user forbidden -> Delete (qty back to 20)
        String adjRes = mockMvc.perform(post("/api/adjustments").with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"adjustmentNumber\":\"ADJ-1001\",\"productName\":\"Router AX\",\"warehouse\":\"WH1\",\"quantity\":5,\"reason\":\"Audit\",\"adjustmentDate\":\"2026-12-15\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Long adjId = Long.parseLong(adjRes.replaceAll(".*\"id\":(\\d+).*", "$1"));
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(custA.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(25)));

        mockMvc.perform(put("/api/adjustments/" + adjId).with(user(custB.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"adjustmentNumber\":\"ADJ-1001\",\"productName\":\"Router AX\",\"warehouse\":\"WH1\",\"quantity\":10}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/adjustments/" + adjId).with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"adjustmentNumber\":\"ADJ-1001\",\"productName\":\"Router AX\",\"warehouse\":\"WH1\",\"quantity\":10,\"reason\":\"Recount\",\"adjustmentDate\":\"2026-12-15\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantity", is(10)));
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(custA.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(30)));

        mockMvc.perform(delete("/api/adjustments/" + adjId).with(user(custA.getEmail())))
                .andExpect(status().isNoContent());
        assertFalse(adjustmentRepository.findById(adjId).isPresent());
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(custA.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(20)));

        // Transfer: Create (10) -> Edit (15) -> Cross-user forbidden -> Delete
        String trfRes = mockMvc.perform(post("/api/stock-transfers").with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"transferNumber\":\"TRF-2001\",\"sourceWarehouse\":\"WH1\",\"destinationWarehouse\":\"WH2\",\"productName\":\"Router AX\",\"quantity\":10,\"status\":\"Completed\",\"transferDate\":\"2026-12-15\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Long trfId = Long.parseLong(trfRes.replaceAll(".*\"id\":(\\d+).*", "$1"));

        mockMvc.perform(put("/api/stock-transfers/" + trfId).with(user(custB.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"transferNumber\":\"TRF-2001\",\"sourceWarehouse\":\"WH1\",\"destinationWarehouse\":\"WH2\",\"productName\":\"Router AX\",\"quantity\":15}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/stock-transfers/" + trfId).with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"transferNumber\":\"TRF-2001\",\"sourceWarehouse\":\"WH1\",\"destinationWarehouse\":\"WH2\",\"productName\":\"Router AX\",\"quantity\":15,\"status\":\"In Transit\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantity", is(15)))
                .andExpect(jsonPath("$.status", is("In Transit")));

        mockMvc.perform(delete("/api/stock-transfers/" + trfId).with(user(custA.getEmail())))
                .andExpect(status().isNoContent());
        assertFalse(stockTransferRepository.findById(trfId).isPresent());

        // Sale: Create (4 -> qty 16) -> Edit (6 -> qty 14) -> Delete (qty restored to 20)
        String saleRes = mockMvc.perform(post("/api/sales").with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"invoiceNumber\":\"INV-S2-1\",\"customerName\":\"Buyer\",\"saleDate\":\"2026-12-15\",\"totalAmount\":14000,\"paymentStatus\":\"Paid\",\"salesChannel\":\"Retail\",\"productName\":\"Router AX\",\"quantity\":4}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Long saleId = Long.parseLong(saleRes.replaceAll(".*\"id\":(\\d+).*", "$1"));
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(custA.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(16)));

        mockMvc.perform(put("/api/sales/" + saleId).with(user(custA.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"invoiceNumber\":\"INV-S2-1\",\"customerName\":\"Buyer Updated\",\"saleDate\":\"2026-12-15\",\"totalAmount\":21000,\"paymentStatus\":\"Paid\",\"salesChannel\":\"Wholesale\",\"productName\":\"Router AX\",\"quantity\":6}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customerName", is("Buyer Updated")))
                .andExpect(jsonPath("$.quantity", is(6)));
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(custA.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(14)));

        // Check Dashboard stats structure matches data.stats.*
        authenticate(custA.getEmail());
        Map<String, Object> dash = dashboardService.getDashboardData();
        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) dash.get("stats");
        assertNotNull(stats);
        assertEquals(1L, ((Number) stats.get("totalProducts")).longValue());

        mockMvc.perform(delete("/api/sales/" + saleId).with(user(custA.getEmail())))
                .andExpect(status().isNoContent());
        assertFalse(saleRepository.findById(saleId).isPresent());
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(custA.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(20)));
    }

    @Test
    @DisplayName("3. Purchase Order Product Binding & Persistent Customer Account Settings + Demo Read-Only Guard")
    void testPurchaseOrderBindingAndSettingsPersistence() throws Exception {
        User customer = registerCustomer("settings_po");
        authenticate(customer.getEmail());

        ProductResponse prod = productService.createProduct(ProductRequest.builder()
                .name("Switch 24P").sku("SKU-SW24").category("Networking")
                .buyPrice(4000.0).sellPrice(6500.0).quantity(5).threshold(3).build());

        String poRes = mockMvc.perform(post("/api/purchase-orders").with(user(customer.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"poNumber\":\"PO-BIND-1\",\"supplier\":\"NetVendor\",\"orderDate\":\"2026-12-15\",\"expectedDelivery\":\"2026-12-20\",\"itemsCount\":8,\"quantity\":8,\"totalAmount\":32000,\"productName\":\"Switch 24P\",\"warehouse\":\"Main Warehouse\",\"status\":\"Pending\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        Long poId = Long.parseLong(poRes.replaceAll(".*\"id\":(\\d+).*", "$1"));
        assertTrue(purchaseOrderRepository.findById(poId).isPresent());
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(customer.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(5)));

        // PUT update status to Received -> stock increases to 13 cleanly
        mockMvc.perform(put("/api/purchase-orders/" + poId).with(user(customer.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"poNumber\":\"PO-BIND-1\",\"supplier\":\"NetVendor\",\"itemsCount\":8,\"quantity\":8,\"totalAmount\":32000,\"productName\":\"Switch 24P\",\"warehouse\":\"Main Warehouse\",\"status\":\"Received\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("Received")));
        mockMvc.perform(get("/api/products/" + prod.getId()).with(user(customer.getEmail())))
                .andExpect(status().isOk()).andExpect(jsonPath("$.quantity", is(13)));

        // Customer persistent profile update
        mockMvc.perform(put("/api/auth/profile").with(user(customer.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Updated Customer Name\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name", is("Updated Customer Name")));
        assertEquals("Updated Customer Name", userRepository.findById(customer.getId()).orElseThrow().getName());

        // Wrong current password rejected
        mockMvc.perform(put("/api/auth/password").with(user(customer.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"WrongPass!\",\"newPassword\":\"NewPass123!\",\"confirmPassword\":\"NewPass123!\"}"))
                .andExpect(status().isBadRequest());

        // Correct password change persists BCrypt hash and authenticates via /api/auth/login
        mockMvc.perform(put("/api/auth/password").with(user(customer.getEmail())).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"Stage2Pass!\",\"newPassword\":\"NewPass123!\",\"confirmPassword\":\"NewPass123!\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + customer.getEmail() + "\",\"password\":\"NewPass123!\"}"))
                .andExpect(status().isOk());

        // Demo account remains strictly read-only for settings & mutations
        mockMvc.perform(put("/api/auth/profile").with(user(demoEmail)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Hacked Demo\"}"))
                .andExpect(status().isForbidden());
    }
}

