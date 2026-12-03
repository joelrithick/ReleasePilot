package com.releasepilot.orchestration.controller;

import com.releasepilot.orchestration.model.Deployment;
import com.releasepilot.orchestration.model.DeploymentStage;
import com.releasepilot.orchestration.service.DeploymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/deployments")
@RequiredArgsConstructor
public class DeploymentController {

    private final DeploymentService deploymentService;

    @GetMapping
    public ResponseEntity<List<Deployment>> getAll() {
        return ResponseEntity.ok(deploymentService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Deployment> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(deploymentService.findById(id));
    }

    @PostMapping
    public ResponseEntity<Deployment> create(@RequestBody Map<String, String> body) {
        UUID releaseId = UUID.fromString(body.get("releaseId"));
        return ResponseEntity.status(HttpStatus.CREATED).body(deploymentService.create(releaseId));
    }

    @PostMapping("/{id}/advance")
    public ResponseEntity<Map<String, Object>> advance(@PathVariable UUID id) {
        return ResponseEntity.ok(deploymentService.advance(id));
    }

    @PostMapping("/{id}/rollback")
    public ResponseEntity<Map<String, Object>> rollback(@PathVariable UUID id) {
        return ResponseEntity.ok(deploymentService.rollback(id));
    }

    @GetMapping("/{id}/stages")
    public ResponseEntity<List<DeploymentStage>> getStages(@PathVariable UUID id) {
        return ResponseEntity.ok(deploymentService.findStages(id));
    }
}
