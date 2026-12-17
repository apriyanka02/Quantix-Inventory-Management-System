package com.quantix.inventory.controller;

import com.quantix.inventory.dto.ChangePasswordRequest;
import com.quantix.inventory.dto.LoginRequest;
import com.quantix.inventory.dto.MessageResponse;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.dto.UpdateProfileRequest;
import com.quantix.inventory.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final AuthenticationManager authenticationManager;

    @Value("${quantix.demo.email:demo@quantix.com}")
    private String demoEmail;

    @Value("${quantix.demo.password:}")
    private String demoPassword;

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            return ResponseEntity.badRequest().body(new MessageResponse("Passwords do not match"));
        }

        try {
            authService.registerUser(request);
            return ResponseEntity.ok(new MessageResponse("Registration successful"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        if (!authService.existsByEmail(request.getEmail())) {
            return ResponseEntity.status(404).body(new MessageResponse("No account found with this email"));
        }

        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword()));
            SecurityContextHolder.getContext().setAuthentication(authentication);

            SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();
            securityContextRepository.saveContext(SecurityContextHolder.getContext(), httpRequest, httpResponse);

            return ResponseEntity.ok(new MessageResponse("Login successful"));
        } catch (BadCredentialsException e) {
            return ResponseEntity.status(401).body(new MessageResponse("Incorrect password"));
        }
    }

    @PostMapping("/demo")
    public ResponseEntity<?> demoLogin(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        if (demoPassword == null || demoPassword.isBlank()) {
            return ResponseEntity.status(503).body(new MessageResponse("Demo workspace is currently unavailable"));
        }
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(demoEmail, demoPassword));
            SecurityContextHolder.getContext().setAuthentication(authentication);

            SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();
            securityContextRepository.saveContext(SecurityContextHolder.getContext(), httpRequest, httpResponse);

            return ResponseEntity.ok(Map.of(
                    "message", "Demo login successful",
                    "email", demoEmail,
                    "accountType", "DEMO"
            ));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(new MessageResponse("Failed to authenticate demo account"));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser() {
        return ResponseEntity.ok(authService.getCurrentUserInfo());
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(authService.updateProfile(request));
    }

    @PutMapping("/password")
    public ResponseEntity<?> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        authService.changePassword(request);
        return ResponseEntity.ok(new MessageResponse("Password updated successfully"));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return ResponseEntity.ok(new MessageResponse("Logout successful"));
    }
}
