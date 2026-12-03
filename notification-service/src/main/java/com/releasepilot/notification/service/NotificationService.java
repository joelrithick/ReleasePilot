package com.releasepilot.notification.service;

import com.releasepilot.notification.model.Notification;
import com.releasepilot.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public List<Notification> findAll() {
        return notificationRepository.findAllByOrderByReceivedAtDesc();
    }

    public Notification findById(UUID id) {
        return notificationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Notification not found: " + id));
    }

    public List<Notification> findByDeploymentId(String deploymentId) {
        return notificationRepository.findByDeploymentIdOrderByReceivedAtDesc(deploymentId);
    }

    @Transactional
    public Notification save(String eventType, String deploymentId, String releaseId, String message) {
        Notification notification = Notification.builder()
                .eventType(eventType)
                .deploymentId(deploymentId)
                .releaseId(releaseId)
                .message(message)
                .build();
        return notificationRepository.save(notification);
    }

    @Transactional
    public Notification markRead(UUID id) {
        Notification n = findById(id);
        n.setRead(true);
        return notificationRepository.save(n);
    }

    @Transactional
    public int markAllRead() {
        List<Notification> unread = notificationRepository.findByReadFalseOrderByReceivedAtDesc();
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
        return unread.size();
    }

    public List<Notification> findUnread() {
        return notificationRepository.findByReadFalseOrderByReceivedAtDesc();
    }
}
