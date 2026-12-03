package com.releasepilot.health.service;

import com.releasepilot.health.model.HealthMetrics;
import com.releasepilot.health.model.Threshold;
import com.releasepilot.health.repository.HealthMetricsRepository;
import com.releasepilot.health.repository.ThresholdRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class HealthEvalService {

    private final HealthMetricsRepository metricsRepository;
    private final ThresholdRepository thresholdRepository;

    @EventListener(ApplicationReadyEvent.class)
    public void seedDefaultThreshold() {
        if (thresholdRepository.findTopByOrderByUpdatedAtDesc().isEmpty()) {
            thresholdRepository.save(Threshold.builder()
                    .maxErrorRate(new BigDecimal("5.0"))
                    .maxLatencyMs(2000)
                    .build());
        }
    }

    @Transactional
    public HealthMetrics ingestMetrics(String deploymentId, BigDecimal errorRate, int avgLatencyMs) {
        HealthMetrics metrics = HealthMetrics.builder()
                .deploymentId(deploymentId)
                .errorRate(errorRate)
                .avgLatencyMs(avgLatencyMs)
                .build();
        return metricsRepository.save(metrics);
    }

    public Map<String, Object> evaluate(String deploymentId) {
        Threshold threshold = thresholdRepository.findTopByOrderByUpdatedAtDesc()
                .orElse(Threshold.builder()
                        .maxErrorRate(new BigDecimal("5.0"))
                        .maxLatencyMs(2000)
                        .build());

        Optional<HealthMetrics> latestOpt = metricsRepository
                .findTopByDeploymentIdOrderByRecordedAtDesc(deploymentId);

        Map<String, Object> result = new HashMap<>();
        result.put("deploymentId", deploymentId);
        result.put("maxErrorRate", threshold.getMaxErrorRate());
        result.put("maxLatencyMs", threshold.getMaxLatencyMs());

        if (latestOpt.isEmpty()) {
            result.put("status", "HEALTHY");
            result.put("reason", "NO_METRICS_YET");
            result.put("errorRate", 0.0);
            result.put("avgLatencyMs", 0);
            return result;
        }

        HealthMetrics metrics = latestOpt.get();
        result.put("errorRate", metrics.getErrorRate());
        result.put("avgLatencyMs", metrics.getAvgLatencyMs());

        boolean errorRateBreached = metrics.getErrorRate().compareTo(threshold.getMaxErrorRate()) > 0;
        boolean latencyBreached = metrics.getAvgLatencyMs() > threshold.getMaxLatencyMs();

        if (errorRateBreached) {
            result.put("status", "UNHEALTHY");
            result.put("reason", "ERROR_RATE_EXCEEDED");
        } else if (latencyBreached) {
            result.put("status", "UNHEALTHY");
            result.put("reason", "LATENCY_EXCEEDED");
        } else {
            result.put("status", "HEALTHY");
            result.put("reason", "ALL_METRICS_WITHIN_THRESHOLD");
        }

        return result;
    }

    public Map<String, Object> getSnapshot(String deploymentId) {
        Optional<HealthMetrics> latest = metricsRepository
                .findTopByDeploymentIdOrderByRecordedAtDesc(deploymentId);

        Map<String, Object> snapshot = new HashMap<>();
        snapshot.put("deploymentId", deploymentId);
        if (latest.isPresent()) {
            snapshot.put("errorRate", latest.get().getErrorRate());
            snapshot.put("avgLatencyMs", latest.get().getAvgLatencyMs());
            snapshot.put("recordedAt", latest.get().getRecordedAt());
        } else {
            snapshot.put("message", "No metrics recorded yet");
        }
        return snapshot;
    }

    @Transactional
    public Threshold updateThresholds(BigDecimal maxErrorRate, Integer maxLatencyMs) {
        Threshold threshold = thresholdRepository.findTopByOrderByUpdatedAtDesc()
                .orElse(new Threshold());
        if (maxErrorRate != null) threshold.setMaxErrorRate(maxErrorRate);
        if (maxLatencyMs != null) threshold.setMaxLatencyMs(maxLatencyMs);
        return thresholdRepository.save(threshold);
    }

    public List<HealthMetrics> getAllMetrics() {
        return metricsRepository.findAllByOrderByRecordedAtDesc();
    }

    public List<HealthMetrics> getMetricsByDeployment(String deploymentId) {
        return metricsRepository.findByDeploymentIdOrderByRecordedAtDesc(deploymentId);
    }

    public Map<String, Object> getThresholds() {
        Threshold threshold = thresholdRepository.findTopByOrderByUpdatedAtDesc()
                .orElse(Threshold.builder()
                        .maxErrorRate(new BigDecimal("5.0"))
                        .maxLatencyMs(2000)
                        .build());
        Map<String, Object> result = new HashMap<>();
        result.put("maxErrorRate", threshold.getMaxErrorRate());
        result.put("maxLatencyMs", threshold.getMaxLatencyMs());
        return result;
    }
}
