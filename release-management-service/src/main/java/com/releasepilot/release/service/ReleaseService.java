package com.releasepilot.release.service;

import com.releasepilot.release.model.Release;
import com.releasepilot.release.repository.ReleaseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReleaseService {

    private final ReleaseRepository releaseRepository;

    public List<Release> findAll() {
        return releaseRepository.findAll();
    }

    public Release findById(UUID id) {
        return releaseRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Release not found: " + id));
    }

    @Transactional
    public Release create(String name, String version, String description) {
        Release release = Release.builder()
                .name(name)
                .version(version)
                .description(description)
                .status(Release.ReleaseStatus.DRAFT)
                .build();
        return releaseRepository.save(release);
    }

    @Transactional
    public Release updateStatus(UUID id, Release.ReleaseStatus newStatus) {
        Release release = findById(id);
        release.setStatus(newStatus);
        return releaseRepository.save(release);
    }

    @Transactional
    public void delete(UUID id) {
        Release release = findById(id);
        if (release.getStatus() != Release.ReleaseStatus.DRAFT) {
            throw new RuntimeException("Only DRAFT releases can be deleted");
        }
        releaseRepository.deleteById(id);
    }
}
