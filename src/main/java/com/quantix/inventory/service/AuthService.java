package com.quantix.inventory.service;

import com.quantix.inventory.dto.ChangePasswordRequest;
import com.quantix.inventory.dto.RegisterRequest;
import com.quantix.inventory.dto.UpdateProfileRequest;
import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.BadRequestException;
import com.quantix.inventory.repository.UserRepository;
import com.quantix.inventory.security.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUserService currentUserService;

    @Transactional
    public User registerUser(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Account already exists. Please login.");
        }

        User user = User.builder()
                .name(request.getName())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .accountType("CUSTOMER")
                .build();

        return userRepository.save(user);
    }

    public boolean existsByEmail(String email) {
        return email != null && userRepository.existsByEmail(email);
    }

    public Map<String, Object> getCurrentUserInfo() {
        User user = currentUserService.getCurrentUser();
        if (user == null) {
            return Map.of("authenticated", false);
        }
        return Map.of(
                "authenticated", true,
                "id", user.getId(),
                "name", user.getName(),
                "email", user.getEmail(),
                "accountType", user.getAccountType()
        );
    }

    @Transactional
    public Map<String, Object> updateProfile(UpdateProfileRequest request) {
        User user = currentUserService.getRequiredCurrentUser();
        String trimmedName = request.getName().trim();
        if (trimmedName.isEmpty()) {
            throw new BadRequestException("Full name is required");
        }
        user.setName(trimmedName);
        User saved = userRepository.save(user);
        return Map.of(
                "authenticated", true,
                "id", saved.getId(),
                "name", saved.getName(),
                "email", saved.getEmail(),
                "accountType", saved.getAccountType(),
                "message", "Profile updated successfully"
        );
    }

    @Transactional
    public void changePassword(ChangePasswordRequest request) {
        User user = currentUserService.getRequiredCurrentUser();
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new BadRequestException("New password and confirm password do not match");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }
}
