package com.releasepilot.release.controller;

import com.releasepilot.release.model.Release;
import com.releasepilot.release.service.ReleaseService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/releases")
@RequiredArgsConstructor
public class ReleaseController {

    private final ReleaseService releaseService;

    @GetMapping
    public ResponseEntity<List<Release>> getAll() {
        return ResponseEntity.ok(releaseService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Release> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(releaseService.findById(id));
    }

    @PostMapping
    public ResponseEntity<Release> create(@RequestBody Map<String, String> body) {
        Release release = releaseService.create(
                body.get("name"),
                body.get("version"),
                body.get("description")
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(release);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Release> updateStatus(@PathVariable UUID id,
                                                 @RequestBody Map<String, String> body) {
        Release.ReleaseStatus status = Release.ReleaseStatus.valueOf(body.get("status"));
        return ResponseEntity.ok(releaseService.updateStatus(id, status));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        releaseService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
