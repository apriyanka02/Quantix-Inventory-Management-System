package com.quantix.inventory;

import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@Transactional
public class Stage3SecurityAndHealthTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private AuthService authService;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    @DisplayName("1. Health check endpoint /api/health returns UP without leaking secrets")
    void testHealthEndpointSafePayload() throws Exception {
        String body = mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")))
                .andExpect(jsonPath("$.service", is("quantix-inventory")))
                .andExpect(jsonPath("$.database", is("UP")))
                .andExpect(jsonPath("$.timestamp", notNullValue()))
                .andReturn()
                .getResponse()
                .getContentAsString();

        String lower = body.toLowerCase();
        assertFalse(lower.contains("jdbc:"));
        assertFalse(lower.contains("password"));
        assertFalse(lower.contains("username"));
        assertFalse(lower.contains("quantix_db"));
        assertFalse(lower.contains("admin@123"));
    }

    @Test
    @DisplayName("2. CORS allows only configured frontend origins with credentials and blocks unauthorized origins")
    void testCorsStrictOriginsAndCrossOriginApiAuth() throws Exception {
        // Allowed Vercel origin gets explicit Access-Control-Allow-Origin & Allow-Credentials
        mockMvc.perform(options("/api/products")
                        .header("Origin", "https://quantix.vercel.app")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://quantix.vercel.app"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));

        // Unconfigured origin receives no Access-Control-Allow-Origin header
        MockHttpServletResponse disallowedResp = mockMvc.perform(options("/api/products")
                        .header("Origin", "https://evil-site.example.com")
                        .header("Access-Control-Request-Method", "GET"))
                .andReturn()
                .getResponse();
        assertNull(disallowedResp.getHeader("Access-Control-Allow-Origin"));

        // Cross-origin unauthenticated API request returns clean 401 JSON instead of cross-origin 302 redirect
        mockMvc.perform(get("/api/products")
                        .header("Origin", "https://quantix.vercel.app"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status", is(401)));
    }

    @Test
    @DisplayName("3. Security headers & session authentication remain enforced")
    void testSecurityHeadersAndLoginSessionFlow() throws Exception {
        String email = "stage3_sec_" + System.nanoTime() + "@quantix.test";
        RegisterRequest reg = new RegisterRequest();
        reg.setName("Stage3 Tester");
        reg.setEmail(email);
        reg.setPassword("Stage3Pass!");
        reg.setConfirmPassword("Stage3Pass!");
        authService.registerUser(reg);

        MockHttpServletResponse loginResp = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Stage3Pass!\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "SAMEORIGIN"))
                .andReturn()
                .getResponse();

        assertNotNull(loginResp.getHeader("X-Content-Type-Options"));
    }
}

