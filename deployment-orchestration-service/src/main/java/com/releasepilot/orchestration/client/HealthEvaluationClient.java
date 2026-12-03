package com.releasepilot.orchestration.client;

import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class HealthEvaluationClient {

    private final RestTemplate restTemplate;

    @Value("${health-evaluation.base-url}")
    private String baseUrl;

    @CircuitBreaker(name = "healthEvaluationService", fallbackMethod = "healthCheckFallback")
    public Map<String, Object> evaluate(String deploymentId) {
        String url = baseUrl + "/api/v1/health-eval/" + deploymentId + "/evaluate";
        log.info("Calling Health Evaluation Service: {}", url);
        @SuppressWarnings("unchecked")
        Map<String, Object> result = restTemplate.getForObject(url, Map.class);
        return result;
    }

    @SuppressWarnings("unused")
    public Map<String, Object> healthCheckFallback(String deploymentId, Exception ex) {
        log.warn("Circuit breaker open for deploymentId={}. Reason: {}", deploymentId, ex.getMessage());
        Map<String, Object> fallback = new HashMap<>();
        fallback.put("deploymentId", deploymentId);
        fallback.put("status", "HEALTH_CHECK_UNAVAILABLE");
        fallback.put("reason", "CIRCUIT_BREAKER_OPEN");
        fallback.put("message", "Health evaluation service unavailable. Rollout paused for safety.");
        return fallback;
    }
}
