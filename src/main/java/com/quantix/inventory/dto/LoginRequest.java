package com.quantix.inventory.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LoginRequest {
    @NotBlank(message = "Email required")
    @Email(message = "Valid email format")
    private String email;
    
    @NotBlank(message = "Password required")
    private String password;
}
