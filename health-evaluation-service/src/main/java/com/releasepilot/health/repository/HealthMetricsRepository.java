package com.releasepilot.health.repository;

import com.releasepilot.health.model.HealthMetrics;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface HealthMetricsRepository extends JpaRepository<HealthMetrics, UUID> {
    Optional<HealthMetrics> findTopByDeploymentIdOrderByRecordedAtDesc(String deploymentId);
    List<HealthMetrics> findByDeploymentIdOrderByRecordedAtDesc(String deploymentId);
    List<HealthMetrics> findAllByOrderByRecordedAtDesc();
}
