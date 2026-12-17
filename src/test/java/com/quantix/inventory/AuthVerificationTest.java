package com.quantix.inventory;

import com.quantix.inventory.controller.AuthController;
import com.quantix.inventory.dto.LoginRequest;
import com.quantix.inventory.dto.MessageResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.security.CustomUserDetailsService;
import com.quantix.inventory.service.AuthService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class AuthVerificationTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private CustomUserDetailsService userDetailsService;

    @Test
    @DisplayName("1. User registration succeeds and stores BCrypt-hashed password")
    void testUserRegistrationAndBCrypt() {
        String uniqueEmail = "testuser_" + System.currentTimeMillis() + "@quantix.com";
        String rawPassword = "Password123!";

        RegisterRequest request = new RegisterRequest();
        request.setName("Verification User");
        request.setEmail(uniqueEmail);
        request.setPassword(rawPassword);
        request.setConfirmPassword(rawPassword);

        ResponseEntity<?> response = authController.register(request);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody() instanceof MessageResponse);
        assertEquals("Registration successful", ((MessageResponse) response.getBody()).getMessage());

        // Verify user in MySQL DB
        Optional<User> savedUserOpt = userRepository.findByEmail(uniqueEmail);
        assertTrue(savedUserOpt.isPresent(), "User must exist in the database");

        User savedUser = savedUserOpt.get();
        assertEquals("Verification User", savedUser.getName());
        assertEquals(uniqueEmail, savedUser.getEmail());

        // Verify password is BCrypt hashed (starts with $2a$ or $2b$, length 60)
        assertTrue(savedUser.getPassword().startsWith("$2a$") || savedUser.getPassword().startsWith("$2b$"),
                "Password must be hashed with BCrypt (prefix $2a$ or $2b$)");
        assertEquals(60, savedUser.getPassword().length(), "BCrypt hash length must be exactly 60 characters");
        assertNotEquals(rawPassword, savedUser.getPassword(), "Raw password must never be stored in plain text");
        assertTrue(passwordEncoder.matches(rawPassword, savedUser.getPassword()),
                "BCrypt encoder must successfully verify the raw password against the stored hash");
    }

    @Test
    @DisplayName("2. Prevent duplicate email registration")
    void testPreventDuplicateEmail() {
        String existingEmail = "dup_check_" + System.nanoTime() + "@quantix.com";

        RegisterRequest first = new RegisterRequest();
        first.setName("Original User");
        first.setEmail(existingEmail);
        first.setPassword("Password123!");
        first.setConfirmPassword("Password123!");
        assertEquals(HttpStatus.OK, authController.register(first).getStatusCode());

        RegisterRequest request = new RegisterRequest();
        request.setName("Duplicate User");
        request.setEmail(existingEmail);
        request.setPassword("Password123!");
        request.setConfirmPassword("Password123!");

        ResponseEntity<?> response = authController.register(request);
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody() instanceof MessageResponse);
        assertEquals("Account already exists. Please login.", ((MessageResponse) response.getBody()).getMessage());
    }

    @Test
    @DisplayName("3. Registration validation - password mismatch")
    void testRegistrationPasswordMismatch() {
        RegisterRequest request = new RegisterRequest();
        request.setName("Mismatch User");
        request.setEmail("mismatch_" + System.currentTimeMillis() + "@quantix.com");
        request.setPassword("Password123!");
        request.setConfirmPassword("DifferentPassword123!");

        ResponseEntity<?> response = authController.register(request);
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody() instanceof MessageResponse);
        assertEquals("Passwords do not match", ((MessageResponse) response.getBody()).getMessage());
    }

    @Test
    @DisplayName("4. Login with non-existent email returns 404")
    void testLoginNonExistentEmail() {
        LoginRequest request = new LoginRequest();
        request.setEmail("nonexistent_" + System.currentTimeMillis() + "@quantix.com");
        request.setPassword("SomePassword123!");

        MockHttpServletRequest httpRequest = new MockHttpServletRequest();
        MockHttpServletResponse httpResponse = new MockHttpServletResponse();

        ResponseEntity<?> response = authController.login(request, httpRequest, httpResponse);
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody() instanceof MessageResponse);
        assertEquals("No account found with this email", ((MessageResponse) response.getBody()).getMessage());
    }

    @Test
    @DisplayName("5. Login with incorrect password returns 401")
    void testLoginIncorrectPassword() {
        String email = "wrong_pw_" + System.nanoTime() + "@quantix.com";
        RegisterRequest setup = new RegisterRequest();
        setup.setName("Test User");
        setup.setEmail(email);
        setup.setPassword("CorrectPass123!");
        setup.setConfirmPassword("CorrectPass123!");
        authController.register(setup);

        LoginRequest request = new LoginRequest();
        request.setEmail(email);
        request.setPassword("WrongPassword123!");

        MockHttpServletRequest httpRequest = new MockHttpServletRequest();
        MockHttpServletResponse httpResponse = new MockHttpServletResponse();

        ResponseEntity<?> response = authController.login(request, httpRequest, httpResponse);
        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody() instanceof MessageResponse);
        assertEquals("Incorrect password", ((MessageResponse) response.getBody()).getMessage());
    }

    @Test
    @DisplayName("6. Login with valid credentials succeeds and establishes security context")
    void testLoginSuccess() {
        // Create dedicated user
        String email = "successlogin_" + System.currentTimeMillis() + "@quantix.com";
        String password = "CorrectPassword123!";

        RegisterRequest regRequest = new RegisterRequest();
        regRequest.setName("Valid Login User");
        regRequest.setEmail(email);
        regRequest.setPassword(password);
        regRequest.setConfirmPassword(password);

        ResponseEntity<?> regResponse = authController.register(regRequest);
        assertEquals(HttpStatus.OK, regResponse.getStatusCode());

        // Perform login
        LoginRequest loginRequest = new LoginRequest();
        loginRequest.setEmail(email);
        loginRequest.setPassword(password);

        MockHttpServletRequest httpRequest = new MockHttpServletRequest();
        MockHttpServletResponse httpResponse = new MockHttpServletResponse();

        ResponseEntity<?> loginResponse = authController.login(loginRequest, httpRequest, httpResponse);
        assertEquals(HttpStatus.OK, loginResponse.getStatusCode());
        assertNotNull(loginResponse.getBody());
        assertTrue(loginResponse.getBody() instanceof MessageResponse);
        assertEquals("Login successful", ((MessageResponse) loginResponse.getBody()).getMessage());
    }

    @Test
    @DisplayName("7. CustomUserDetailsService loads user by email correctly")
    void testCustomUserDetailsService() {
        UserDetails userDetails = userDetailsService.loadUserByUsername("demo@quantix.com");
        assertNotNull(userDetails);
        assertEquals("demo@quantix.com", userDetails.getUsername());
        assertNotNull(userDetails.getPassword());
        assertTrue(userDetails.getPassword().startsWith("$2a$") || userDetails.getPassword().startsWith("$2b$"));

        // Non existent user throws UsernameNotFoundException
        assertThrows(UsernameNotFoundException.class, () -> {
            userDetailsService.loadUserByUsername("nonexistent_user@quantix.com");
        });
    }
}
