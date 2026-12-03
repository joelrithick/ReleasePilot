package com.releasepilot.orchestration.messaging;

import com.releasepilot.orchestration.config.RabbitMQConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class EventPublisher {

    private final RabbitTemplate rabbitTemplate;

    public void publishStageAdvanced(String deploymentId, String releaseId, int prevPct, int newPct) {
        Map<String, Object> event = new HashMap<>();
        event.put("eventType", "DEPLOYMENT_STAGE_ADVANCED");
        event.put("deploymentId", deploymentId);
        event.put("releaseId", releaseId);
        event.put("previousPercentage", prevPct);
        event.put("newPercentage", newPct);
        event.put("timestamp", Instant.now().toString());
        rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.ROUTING_ADVANCED, event);
    }

    public void publishRolledBack(String deploymentId, String releaseId, String reason) {
        Map<String, Object> event = new HashMap<>();
        event.put("eventType", "DEPLOYMENT_ROLLED_BACK");
        event.put("deploymentId", deploymentId);
        event.put("releaseId", releaseId);
        event.put("reason", reason);
        event.put("timestamp", Instant.now().toString());
        rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.ROUTING_ROLLED_BACK, event);
    }

    public void publishPaused(String deploymentId, String releaseId, String reason) {
        Map<String, Object> event = new HashMap<>();
        event.put("eventType", "DEPLOYMENT_PAUSED");
        event.put("deploymentId", deploymentId);
        event.put("releaseId", releaseId);
        event.put("reason", reason);
        event.put("timestamp", Instant.now().toString());
        rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.ROUTING_PAUSED, event);
    }

    public void publishCompleted(String deploymentId, String releaseId) {
        Map<String, Object> event = new HashMap<>();
        event.put("eventType", "DEPLOYMENT_COMPLETED");
        event.put("deploymentId", deploymentId);
        event.put("releaseId", releaseId);
        event.put("timestamp", Instant.now().toString());
        rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.ROUTING_COMPLETED, event);
    }
}
