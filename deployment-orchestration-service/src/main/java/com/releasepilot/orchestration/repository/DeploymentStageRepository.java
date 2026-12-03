package com.releasepilot.orchestration.repository;

import com.releasepilot.orchestration.model.DeploymentStage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface DeploymentStageRepository extends JpaRepository<DeploymentStage, UUID> {
    List<DeploymentStage> findByDeploymentIdOrderByExecutedAtAsc(UUID deploymentId);
}
