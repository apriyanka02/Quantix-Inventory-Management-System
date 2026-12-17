package com.quantix.inventory.controller;

import com.quantix.inventory.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportApiController {

    private final ReportService reportService;

    public ResponseEntity<Map<String, Object>> getReportAnalytics() {
        return getReportAnalytics(null, null, null);
    }

    @GetMapping("/analytics")
    public ResponseEntity<Map<String, Object>> getReportAnalytics(
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String channel) {
        return ResponseEntity.ok(reportService.getReportAnalytics(startDate, endDate, channel));
    }
}
