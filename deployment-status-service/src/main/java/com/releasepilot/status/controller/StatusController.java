package com.releasepilot.status.controller;

import com.releasepilot.status.service.StatusService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/status")
@RequiredArgsConstructor
public class StatusController {

    private final StatusService statusService;

    @GetMapping("/{id}")
    public Mono<ResponseEntity<Map<String, Object>>> getById(@PathVariable UUID id) {
        return statusService.getDeploymentStatus(id)
                .map(ResponseEntity::ok)
                .onErrorReturn(ResponseEntity.notFound().build());
    }

    @GetMapping("/active")
    public Mono<ResponseEntity<List<Map<String, Object>>>> getActive() {
        return statusService.getActiveDeployments()
                .map(ResponseEntity::ok);
    }

    @GetMapping("/summary")
    public Mono<ResponseEntity<Map<String, Object>>> getSummary() {
        return statusService.getSummary()
                .map(ResponseEntity::ok);
    }
}
