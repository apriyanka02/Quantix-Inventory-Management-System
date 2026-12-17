package com.quantix.inventory.security;

import com.quantix.inventory.entity.User;
import com.quantix.inventory.exception.UnauthorizedException;
import com.quantix.inventory.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CurrentUserService {

    private final UserRepository userRepository;

    public User getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getName() != null && !"anonymousUser".equals(auth.getName())) {
            return userRepository.findByEmail(auth.getName()).orElse(null);
        }
        return null;
    }

    public User getRequiredCurrentUser() {
        User currentUser = getCurrentUser();
        if (currentUser == null) {
            throw new UnauthorizedException("Authentication required");
        }
        return currentUser;
    }
}

