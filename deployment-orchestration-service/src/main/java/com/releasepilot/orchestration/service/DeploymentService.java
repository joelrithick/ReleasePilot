package com.releasepilot.orchestration.service;

import com.releasepilot.orchestration.client.HealthEvaluationClient;
import com.releasepilot.orchestration.messaging.EventPublisher;
import com.releasepilot.orchestration.model.Deployment;
import com.releasepilot.orchestration.model.DeploymentStage;
import com.releasepilot.orchestration.repository.DeploymentRepository;
import com.releasepilot.orchestration.repository.DeploymentStageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class DeploymentService {

    private final DeploymentRepository deploymentRepository;
    private final DeploymentStageRepository stageRepository;
    private final HealthEvaluationClient healthEvaluationClient;
    private final EventPublisher eventPublisher;
    private final RestTemplate restTemplate;

    @Value("${release-management.base-url}")
    private String releaseMgmtUrl;

    private static final List<Integer> ROLLOUT_STAGES = List.of(10, 25, 50, 100);

    @Transactional
    public Deployment create(UUID releaseId) {
        // Verify release exists via synchronous REST call
        String releaseUrl = releaseMgmtUrl + "/api/v1/releases/" + releaseId;
        @SuppressWarnings("unchecked")
        Map<String, Object> releaseData = restTemplate.getForObject(releaseUrl, Map.class);

        String releaseName = releaseData != null
                ? releaseData.get("name") + " v" + releaseData.get("version")
                : "Unknown Release";

        Deployment deployment = Deployment.builder()
                .releaseId(releaseId)
                .releaseName(releaseName)
                .currentPercentage(0)
                .status(Deployment.DeploymentStatus.PENDING)
                .build();

        return deploymentRepository.save(deployment);
    }

    public List<Deployment> findAll() {
        return deploymentRepository.findAll();
    }

    public Deployment findById(UUID id) {
        return deploymentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Deployment not found: " + id));
    }

    public List<DeploymentStage> findStages(UUID deploymentId) {
        return stageRepository.findByDeploymentIdOrderByExecutedAtAsc(deploymentId);
    }

    @Transactional
    public Map<String, Object> advance(UUID deploymentId) {
        Deployment deployment = findById(deploymentId);

        if (deployment.getStatus() == Deployment.DeploymentStatus.ROLLED_BACK) {
            throw new RuntimeException("Deployment has been rolled back and cannot advance");
        }
        if (deployment.getStatus() == Deployment.DeploymentStatus.COMPLETED) {
            throw new RuntimeException("Deployment is already complete");
        }

        // Determine next stage percentage
        int nextPct = ROLLOUT_STAGES.stream()
                .filter(p -> p > deployment.getCurrentPercentage())
                .findFirst()
                .orElseThrow(() -> new RuntimeException("No more stages to advance"));

        // Call Health Evaluation Service (Circuit Breaker applied in client)
        Map<String, Object> healthResult = healthEvaluationClient.evaluate(deploymentId.toString());
        String healthStatus = (String) healthResult.get("status");

        Map<String, Object> response = new HashMap<>();

        if ("HEALTH_CHECK_UNAVAILABLE".equals(healthStatus)) {
            // Circuit breaker is open — pause the deployment
            deployment.setStatus(Deployment.DeploymentStatus.PAUSED);
            deploymentRepository.save(deployment);

            recordStage(deploymentId, nextPct, healthStatus, "PAUSED",
                    "Health evaluation service unavailable");

            eventPublisher.publishPaused(deploymentId.toString(),
                    deployment.getReleaseId().toString(),
                    "HEALTH_CHECK_UNAVAILABLE");

            response.put("id", deploymentId);
            response.put("currentPercentage", deployment.getCurrentPercentage());
            response.put("status", "PAUSED");
            response.put("healthStatus", healthStatus);
            response.put("message", healthResult.get("message"));
            return response;
        }

        if ("UNHEALTHY".equals(healthStatus)) {
            // Health is bad — trigger automatic rollback
            String reason = (String) healthResult.getOrDefault("reason", "HEALTH_CHECK_FAILED");
            deployment.setStatus(Deployment.DeploymentStatus.ROLLED_BACK);
            deployment.setCurrentPercentage(0);
            deploymentRepository.save(deployment);

            recordStage(deploymentId, nextPct, healthStatus, "ROLLED_BACK", reason);

            eventPublisher.publishRolledBack(deploymentId.toString(),
                    deployment.getReleaseId().toString(), reason);

            response.put("id", deploymentId);
            response.put("currentPercentage", 0);
            response.put("status", "ROLLED_BACK");
            response.put("healthStatus", healthStatus);
            response.put("reason", reason);
            response.put("errorRate", healthResult.get("errorRate"));
            response.put("avgLatencyMs", healthResult.get("avgLatencyMs"));
            return response;
        }

        // HEALTHY — advance to next stage
        int prevPct = deployment.getCurrentPercentage();
        deployment.setCurrentPercentage(nextPct);

        if (nextPct == 100) {
            deployment.setStatus(Deployment.DeploymentStatus.COMPLETED);
            eventPublisher.publishCompleted(deploymentId.toString(),
                    deployment.getReleaseId().toString());
        } else {
            deployment.setStatus(Deployment.DeploymentStatus.IN_PROGRESS);
            eventPublisher.publishStageAdvanced(deploymentId.toString(),
                    deployment.getReleaseId().toString(), prevPct, nextPct);
        }

        deploymentRepository.save(deployment);
        recordStage(deploymentId, nextPct, healthStatus, "ADVANCED", null);

        response.put("id", deploymentId);
        response.put("currentPercentage", nextPct);
        response.put("status", deployment.getStatus());
        response.put("healthStatus", healthStatus);
        response.put("errorRate", healthResult.get("errorRate"));
        response.put("avgLatencyMs", healthResult.get("avgLatencyMs"));
        return response;
    }

    @Transactional
    public Map<String, Object> rollback(UUID deploymentId) {
        Deployment deployment = findById(deploymentId);

        if (deployment.getStatus() == Deployment.DeploymentStatus.ROLLED_BACK) {
            throw new RuntimeException("Deployment is already rolled back");
        }

        deployment.setStatus(Deployment.DeploymentStatus.ROLLED_BACK);
        deployment.setCurrentPercentage(0);
        deploymentRepository.save(deployment);

        recordStage(deploymentId, 0, "N/A", "ROLLED_BACK", "MANUAL_ROLLBACK");

        eventPublisher.publishRolledBack(deploymentId.toString(),
                deployment.getReleaseId().toString(), "MANUAL_ROLLBACK");

        Map<String, Object> response = new HashMap<>();
        response.put("id", deploymentId);
        response.put("currentPercentage", 0);
        response.put("status", "ROLLED_BACK");
        response.put("reason", "MANUAL_ROLLBACK");
        return response;
    }

    private void recordStage(UUID deploymentId, int percentage, String healthStatus,
                              String action, String reason) {
        List<DeploymentStage> existing = stageRepository
                .findByDeploymentIdOrderByExecutedAtAsc(deploymentId);
        int stageNum = existing.size() + 1;

        DeploymentStage stage = DeploymentStage.builder()
                .deploymentId(deploymentId)
                .stageNumber(stageNum)
                .percentage(percentage)
                .healthStatus(healthStatus)
                .action(action)
                .reason(reason)
                .build();

        stageRepository.save(stage);
    }
}
