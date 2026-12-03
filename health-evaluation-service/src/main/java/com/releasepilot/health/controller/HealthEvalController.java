package com.releasepilot.health.controller;

import com.releasepilot.health.model.HealthMetrics;
import com.releasepilot.health.model.Threshold;
import com.releasepilot.health.service.HealthEvalService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/health-eval")
@RequiredArgsConstructor
public class HealthEvalController {

    private final HealthEvalService healthEvalService;

    @PostMapping("/metrics")
    public ResponseEntity<HealthMetrics> ingestMetrics(@RequestBody Map<String, Object> body) {
        String deploymentId = (String) body.get("deploymentId");
        BigDecimal errorRate = new BigDecimal(body.get("errorRate").toString());
        int avgLatencyMs = Integer.parseInt(body.get("avgLatencyMs").toString());
        return ResponseEntity.ok(healthEvalService.ingestMetrics(deploymentId, errorRate, avgLatencyMs));
    }

    @GetMapping("/metrics")
    public ResponseEntity<List<HealthMetrics>> getAllMetrics() {
        return ResponseEntity.ok(healthEvalService.getAllMetrics());
    }

    @GetMapping("/{deploymentId}/metrics")
    public ResponseEntity<List<HealthMetrics>> getMetricsByDeployment(@PathVariable String deploymentId) {
        return ResponseEntity.ok(healthEvalService.getMetricsByDeployment(deploymentId));
    }

    @GetMapping("/{deploymentId}/evaluate")
    public ResponseEntity<Map<String, Object>> evaluate(@PathVariable String deploymentId) {
        return ResponseEntity.ok(healthEvalService.evaluate(deploymentId));
    }

    @GetMapping("/{deploymentId}/snapshot")
    public ResponseEntity<Map<String, Object>> snapshot(@PathVariable String deploymentId) {
        return ResponseEntity.ok(healthEvalService.getSnapshot(deploymentId));
    }

    @PutMapping("/thresholds")
    public ResponseEntity<Threshold> updateThresholds(@RequestBody Map<String, Object> body) {
        BigDecimal maxErrorRate = body.containsKey("maxErrorRate")
                ? new BigDecimal(body.get("maxErrorRate").toString()) : null;
        Integer maxLatencyMs = body.containsKey("maxLatencyMs")
                ? Integer.parseInt(body.get("maxLatencyMs").toString()) : null;
        return ResponseEntity.ok(healthEvalService.updateThresholds(maxErrorRate, maxLatencyMs));
    }

    @GetMapping("/thresholds")
    public ResponseEntity<Map<String, Object>> getThresholds() {
        return ResponseEntity.ok(healthEvalService.getThresholds());
    }
}
