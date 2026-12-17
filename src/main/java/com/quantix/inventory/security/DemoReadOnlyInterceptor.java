package com.quantix.inventory.security;

import com.quantix.inventory.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@RequiredArgsConstructor
public class DemoReadOnlyInterceptor implements HandlerInterceptor {

    private final CurrentUserService currentUserService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String method = request.getMethod();

        if ("POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method) ||
            "DELETE".equalsIgnoreCase(method) || "PATCH".equalsIgnoreCase(method)) {

            String uri = request.getRequestURI();
            if (uri.startsWith("/api/auth/login") || uri.startsWith("/api/auth/register")
                    || uri.startsWith("/api/auth/demo") || uri.startsWith("/api/auth/logout")) {
                return true;
            }

            User user = currentUserService.getCurrentUser();
            if (user != null && "DEMO".equalsIgnoreCase(user.getAccountType())) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setContentType("application/json");
                response.setCharacterEncoding("UTF-8");
                response.getWriter().write("{\"error\": \"Forbidden\", \"message\": \"Demo account is read-only. Changes are not permitted in demo mode.\"}");
                return false;
            }
        }
        return true;
    }
}
