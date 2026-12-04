package com.releasepilot.status.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class StatusService {

    private final WebClient.Builder webClientBuilder;

    @Value("${deployment-orchestration.base-url}")
    private String deploymentOrchUrl;

    @SuppressWarnings("unchecked")
    public Mono<Map<String, Object>> getDeploymentStatus(UUID id) {
        return webClientBuilder.build()
                .get()
                .uri(deploymentOrchUrl + "/api/v1/deployments/" + id)
                .retrieve()
                .bodyToMono(Map.class)
                .map(d -> (Map<String, Object>) d);
    }

    @SuppressWarnings("unchecked")
    public Mono<List<Map<String, Object>>> getActiveDeployments() {
        return webClientBuilder.build()
                .get()
                .uri(deploymentOrchUrl + "/api/v1/deployments")
                .retrieve()
                .bodyToFlux(Map.class)
                .filter(d -> {
                    Object status = d.get("status");
                    return "IN_PROGRESS".equals(status) || "PENDING".equals(status);
                })
                .map(d -> (Map<String, Object>) d)
                .collectList();
    }

    @SuppressWarnings("unchecked")
    public Mono<Map<String, Object>> getSummary() {
        return webClientBuilder.build()
                .get()
                .uri(deploymentOrchUrl + "/api/v1/deployments")
                .retrieve()
                .bodyToFlux(Map.class)
                .collectList()
                .map(all -> {
                    long active = all.stream().filter(d -> "IN_PROGRESS".equals(d.get("status"))).count();
                    long pending = all.stream().filter(d -> "PENDING".equals(d.get("status"))).count();
                    long completed = all.stream().filter(d -> "COMPLETED".equals(d.get("status"))).count();
                    long rolledBack = all.stream().filter(d -> "ROLLED_BACK".equals(d.get("status"))).count();
                    return Map.<String, Object>of(
                            "total", all.size(),
                            "active", active,
                            "pending", pending,
                            "completed", completed,
                            "rolledBack", rolledBack
                    );
                });
    }
}
