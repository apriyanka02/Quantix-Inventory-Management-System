package com.quantix.inventory.controller;

import com.quantix.inventory.service.ForecastService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/forecasting")
@RequiredArgsConstructor
public class ForecastApiController {

    private final ForecastService forecastService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getForecast() {
        return ResponseEntity.ok(forecastService.getForecast());
    }
}
