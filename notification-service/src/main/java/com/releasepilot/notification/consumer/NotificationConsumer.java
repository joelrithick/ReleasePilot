package com.releasepilot.notification.consumer;

import com.releasepilot.notification.config.RabbitMQConfig;
import com.releasepilot.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationConsumer {

    private final NotificationService notificationService;

    @RabbitListener(queues = RabbitMQConfig.QUEUE_NOTIFICATIONS)
    public void handleEvent(Map<String, Object> payload) {
        log.info("Received event: {}", payload);

        String eventType = (String) payload.getOrDefault("eventType", "UNKNOWN");
        String deploymentId = (String) payload.get("deploymentId");
        String releaseId = (String) payload.get("releaseId");

        String message = buildMessage(eventType, payload);

        notificationService.save(eventType, deploymentId, releaseId, message);
        log.info("Notification saved for event: {} deploymentId: {}", eventType, deploymentId);
    }

    private String buildMessage(String eventType, Map<String, Object> payload) {
        return switch (eventType) {
            case "DEPLOYMENT_STAGE_ADVANCED" ->
                String.format("Deployment %s advanced from %s%% to %s%%",
                        payload.get("deploymentId"),
                        payload.get("previousPercentage"),
                        payload.get("newPercentage"));
            case "DEPLOYMENT_ROLLED_BACK" ->
                String.format("Deployment %s rolled back. Reason: %s",
                        payload.get("deploymentId"),
                        payload.get("reason"));
            case "DEPLOYMENT_PAUSED" ->
                String.format("Deployment %s paused. Reason: %s",
                        payload.get("deploymentId"),
                        payload.get("reason"));
            case "DEPLOYMENT_COMPLETED" ->
                String.format("Deployment %s completed successfully at 100%%",
                        payload.get("deploymentId"));
            default ->
                String.format("Event received: %s for deployment %s",
                        eventType, payload.get("deploymentId"));
        };
    }
}
