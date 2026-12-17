package com.quantix.inventory.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {
    @NotBlank(message = "Name cannot be empty")
    private String name;
    
    @NotBlank(message = "Email required")
    @Email(message = "Valid email format")
    private String email;
    
    @NotBlank(message = "Password required")
    @Size(min = 8, message = "Password minimum length 8")
    private String password;
    
    @NotBlank(message = "Confirm password required")
    private String confirmPassword;
}
