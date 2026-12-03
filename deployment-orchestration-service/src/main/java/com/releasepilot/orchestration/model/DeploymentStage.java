package com.releasepilot.orchestration.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "deployment_stages")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeploymentStage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "deployment_id", nullable = false)
    private UUID deploymentId;

    @Column(name = "stage_number")
    private Integer stageNumber;

    private Integer percentage;

    @Column(name = "health_status")
    private String healthStatus;

    private String action;

    private String reason;

    @Column(name = "executed_at")
    private LocalDateTime executedAt;

    @PrePersist
    protected void onCreate() {
        executedAt = LocalDateTime.now();
    }
}
