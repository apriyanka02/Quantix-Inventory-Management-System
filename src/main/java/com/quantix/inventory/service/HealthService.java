package com.quantix.inventory.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class HealthService {

    private final DataSource dataSource;

    /**
     * Checks application and database availability without exposing credentials or internal configuration.
     */
    public Map<String, Object> checkHealth() {
        boolean dbUp = false;
        try (Connection connection = dataSource.getConnection()) {
            dbUp = connection != null && connection.isValid(2);
        } catch (Exception ignored) {
            dbUp = false;
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("status", dbUp ? "UP" : "DOWN");
        payload.put("service", "quantix-inventory");
        payload.put("database", dbUp ? "UP" : "DOWN");
        payload.put("timestamp", Instant.now().toString());
        return payload;
    }
}

