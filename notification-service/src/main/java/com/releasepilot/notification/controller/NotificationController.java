package com.releasepilot.notification.controller;

import com.releasepilot.notification.model.Notification;
import com.releasepilot.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<List<Notification>> getAll(
            @RequestParam(required = false) String deploymentId) {
        if (deploymentId != null) {
            return ResponseEntity.ok(notificationService.findByDeploymentId(deploymentId));
        }
        return ResponseEntity.ok(notificationService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Notification> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(notificationService.findById(id));
    }
}
