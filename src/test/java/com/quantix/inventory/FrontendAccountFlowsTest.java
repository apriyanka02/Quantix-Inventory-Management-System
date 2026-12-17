package com.quantix.inventory;

import com.quantix.inventory.controller.AuthController;
import com.quantix.inventory.dto.LoginRequest;
import com.quantix.inventory.dto.MessageResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.service.DashboardService;
import com.quantix.inventory.service.ProductService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class FrontendAccountFlowsTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DashboardService dashboardService;

    @Autowired
    private ProductService productService;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    @Value("${quantix.demo.password:Demo@Quantix2026!}")
    private String demoPassword;

    @Test
    @DisplayName("1. Explore Demo flow: POST /api/auth/demo authenticates demo account and opens demo workspace")
    void testExploreDemoFlow() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);

        ResponseEntity<?> demoRes = authController.demoLogin(request, response);
        assertEquals(HttpStatus.OK, demoRes.getStatusCode());
        assertNotNull(demoRes.getBody());

        // Verify current user state via /api/auth/me
        ResponseEntity<?> meRes = authController.getCurrentUser();
        assertEquals(HttpStatus.OK, meRes.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> meBody = (Map<String, Object>) meRes.getBody();
        assertNotNull(meBody);
        assertEquals(true, meBody.get("authenticated"));
        assertEquals(demoEmail, meBody.get("email"));
        assertEquals("DEMO", meBody.get("accountType"), "Must have accountType DEMO for clear demo indicator");

        // Verify demo workspace data matches real DB records (no fabricated 532 count)
        long actualDemoProducts = productService.getAllProducts().size();
        assertTrue(actualDemoProducts > 0, "Demo account must have seeded DB products");
        Map<String, Object> dashboard = dashboardService.getDashboardData();
        assertEquals(false, dashboard.get("isEmpty"), "Demo workspace must not be empty");
        @SuppressWarnings("unchecked")
        Map<String, Object> stats = (Map<String, Object>) dashboard.get("stats");
        assertEquals(actualDemoProducts, ((Number) stats.get("totalProducts")).longValue(),
                "Dashboard totalProducts must match actual DB product count");
        Map<String, Object> prodStats = productService.getProductStats();
        assertEquals(actualDemoProducts, ((Number) prodStats.get("totalProducts")).longValue(),
                "Product stats totalProducts must match actual DB product count");

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("2. Get Started flow: Opens customer registration and creates a real customer account")
    void testGetStartedCustomerRegistrationFlow() {
        long ts = System.currentTimeMillis();
        String customerEmail = "flow_cust_" + ts + "@quantix.com";
        String password = "CustomerPass123!";

        RegisterRequest regReq = new RegisterRequest();
        regReq.setName("New Customer");
        regReq.setEmail(customerEmail);
        regReq.setPassword(password);
        regReq.setConfirmPassword(password);

        ResponseEntity<?> regRes = authController.register(regReq);
        assertEquals(HttpStatus.OK, regRes.getStatusCode());
        assertTrue(regRes.getBody() instanceof MessageResponse);

        // Verify customer user in database
        Optional<User> savedOpt = userRepository.findByEmail(customerEmail);
        assertTrue(savedOpt.isPresent());
        User saved = savedOpt.get();
        assertEquals("CUSTOMER", saved.getAccountType(), "Must be registered as CUSTOMER");
        assertEquals("New Customer", saved.getName());
    }

    @Test
    @DisplayName("3. Login authenticates existing customer and provides session state")
    void testLoginFlow() {
        long ts = System.currentTimeMillis();
        String customerEmail = "login_flow_" + ts + "@quantix.com";
        String password = "CustomerPass123!";

        RegisterRequest regReq = new RegisterRequest();
        regReq.setName("Login Tester");
        regReq.setEmail(customerEmail);
        regReq.setPassword(password);
        regReq.setConfirmPassword(password);
        authController.register(regReq);

        // Perform login
        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail(customerEmail);
        loginReq.setPassword(password);

        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();

        ResponseEntity<?> loginRes = authController.login(loginReq, request, response);
        assertEquals(HttpStatus.OK, loginRes.getStatusCode());

        // Verify /api/auth/me returns customer session
        ResponseEntity<?> meRes = authController.getCurrentUser();
        @SuppressWarnings("unchecked")
        Map<String, Object> meBody = (Map<String, Object>) meRes.getBody();
        assertNotNull(meBody);
        assertEquals(true, meBody.get("authenticated"));
        assertEquals("CUSTOMER", meBody.get("accountType"), "Must be CUSTOMER, no demo indicator");
        assertEquals("Login Tester", meBody.get("name"));
        assertEquals(customerEmail, meBody.get("email"));

        // Invalid login check
        LoginRequest badLogin = new LoginRequest();
        badLogin.setEmail(customerEmail);
        badLogin.setPassword("WrongPass!");
        ResponseEntity<?> badRes = authController.login(badLogin, request, response);
        assertEquals(HttpStatus.UNAUTHORIZED, badRes.getStatusCode());

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("4. Logout terminates the session completely")
    void testLogoutFlow() {
        // Authenticate as demo user
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);

        authController.demoLogin(request, response);
        assertTrue(session.getAttribute("SPRING_SECURITY_CONTEXT") != null || SecurityContextHolder.getContext().getAuthentication() != null);

        // Perform logout
        ResponseEntity<?> logoutRes = authController.logout(request);
        assertEquals(HttpStatus.OK, logoutRes.getStatusCode());
        assertTrue(session.isInvalid());
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        // Check /api/auth/me
        ResponseEntity<?> meRes = authController.getCurrentUser();
        @SuppressWarnings("unchecked")
        Map<String, Object> meBody = (Map<String, Object>) meRes.getBody();
        assertEquals(false, meBody.get("authenticated"));
    }

    @Test
    @DisplayName("5. Dashboard navigation respects the authenticated account: Customer vs Demo indicator")
    void testDashboardRespectsAccountType() {
        // Customer login
        long ts = System.currentTimeMillis();
        String customerEmail = "dash_flow_" + ts + "@quantix.com";
        authController.register(new RegisterRequest() {{
            setName("Dash Customer"); setEmail(customerEmail); setPassword("Pass123!"); setConfirmPassword("Pass123!");
        }});

        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpServletResponse response = new MockHttpServletResponse();
        authController.login(new LoginRequest() {{
            setEmail(customerEmail); setPassword("Pass123!");
        }}, request, response);

        // Customer sees onboarding guidance and empty inventory
        Map<String, Object> custDashboard = dashboardService.getDashboardData();
        assertEquals(true, custDashboard.get("isEmpty"), "New customer dashboard must be empty");
        assertNotNull(custDashboard.get("onboarding"), "Customer must receive onboarding guidance");

        // Logout
        authController.logout(request);

        // Demo user logs in
        authController.demoLogin(request, response);
        Map<String, Object> demoDashboard = dashboardService.getDashboardData();
        assertEquals(false, demoDashboard.get("isEmpty"), "Demo dashboard must be populated");
        assertNull(demoDashboard.get("onboarding"), "Demo user does not need empty onboarding");

        SecurityContextHolder.clearContext();
    }
}

