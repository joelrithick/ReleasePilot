package com.releasepilot.notification.repository;

import com.releasepilot.notification.model.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    List<Notification> findByDeploymentIdOrderByReceivedAtDesc(String deploymentId);
    List<Notification> findByReadFalseOrderByReceivedAtDesc();
    List<Notification> findAllByOrderByReceivedAtDesc();
}
