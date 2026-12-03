# ReleasePilot

Progressive Release and Rollback Platform  
BITS WILP Scalable Services — Assignment 2

---

## Architecture Overview

Four independent Spring Boot 3 / Java 21 microservices, each with its own PostgreSQL database, communicating via REST (synchronous) and RabbitMQ (asynchronous).

| Service | Port | Responsibility |
|---|---|---|
| Release Management | 8081 | Creates and tracks releases and lifecycle state |
| Deployment Orchestration | 8082 | Manages rollout stages, advances or rolls back |
| Health Evaluation | 8083 | Accepts simulated metrics, evaluates thresholds |
| Notification | 8084 | Consumes events from RabbitMQ, records alerts |

**Core principle:** Database per Service — no service reads another service's database directly.

---

## Prerequisites

- Docker Desktop (with Compose v2)
- Java 21 + Maven (for local development without Docker)
- kubectl + a Kubernetes cluster (Minikube, kind, or cloud)

---

## Quick Start — Docker Compose

```bash
# 1. Clone and enter the project
cd releasepilot

# 2. Copy environment file
cp .env.example .env

# 3. Start everything (databases, RabbitMQ, all four services)
docker compose up --build

# 4. Verify all services are healthy
curl http://localhost:8081/actuator/health
curl http://localhost:8082/actuator/health
curl http://localhost:8083/actuator/health
curl http://localhost:8084/actuator/health
```

Services are ready when all return `{"status":"UP"}`.

RabbitMQ management UI: http://localhost:15672 (guest / guest)

---

## End-to-End Demo

### Step 1 — Inject healthy metrics

```bash
curl -X POST http://localhost:8083/api/v1/health-eval/metrics \
  -H "Content-Type: application/json" \
  -d '{"deploymentId":"dep-demo","errorRate":0.5,"avgLatencyMs":150}'
```

### Step 2 — Create a release

```bash
curl -X POST http://localhost:8081/api/v1/releases \
  -H "Content-Type: application/json" \
  -d '{"name":"payment-service","version":"2.1.0","description":"New payment gateway"}'
```

Copy the `id` from the response — use it as `<RELEASE_ID>` below.

### Step 3 — Create a deployment

```bash
curl -X POST http://localhost:8082/api/v1/deployments \
  -H "Content-Type: application/json" \
  -d '{"releaseId":"<RELEASE_ID>"}'
```

Copy the `id` — use as `<DEPLOYMENT_ID>` below.

### Step 4 — Advance through stages (healthy)

```bash
# 0% → 10%
curl -X POST http://localhost:8082/api/v1/deployments/<DEPLOYMENT_ID>/advance

# 10% → 25%
curl -X POST http://localhost:8082/api/v1/deployments/<DEPLOYMENT_ID>/advance

# Check notifications — should show DEPLOYMENT_STAGE_ADVANCED events
curl http://localhost:8084/api/v1/notifications
```

### Step 5 — Inject bad metrics (triggers automatic rollback)

```bash
curl -X POST http://localhost:8083/api/v1/health-eval/metrics \
  -H "Content-Type: application/json" \
  -d '{"deploymentId":"dep-demo","errorRate":8.5,"avgLatencyMs":3200}'

# Attempt to advance — will trigger automatic rollback
curl -X POST http://localhost:8082/api/v1/deployments/<DEPLOYMENT_ID>/advance
```

Response will show `"status":"ROLLED_BACK"` with reason `ERROR_RATE_EXCEEDED`.

Check notifications for rollback event:
```bash
curl http://localhost:8084/api/v1/notifications
```

---

## Circuit Breaker Demo

Configured thresholds: `failureRateThreshold=50%`, `slidingWindowSize=5`, `waitDurationInOpenState=30s`

### Step 1 — Start a fresh deployment with healthy metrics

```bash
curl -X POST http://localhost:8083/api/v1/health-eval/metrics \
  -H "Content-Type: application/json" \
  -d '{"deploymentId":"dep-cb","errorRate":0.3,"avgLatencyMs":100}'

RELEASE=$(curl -s -X POST http://localhost:8081/api/v1/releases \
  -H "Content-Type: application/json" \
  -d '{"name":"cb-test","version":"1.0.0"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

DEP=$(curl -s -X POST http://localhost:8082/api/v1/deployments \
  -H "Content-Type: application/json" \
  -d "{\"releaseId\":\"$RELEASE\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

echo "Deployment ID: $DEP"

# Advance once successfully
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
```

### Step 2 — Stop Health Evaluation Service

```bash
docker compose stop health-evaluation-service
```

### Step 3 — Send advance requests until Circuit Breaker opens

```bash
# Each call fails, counting toward the breaker threshold
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
```

After enough failures, response changes to:
```json
{
  "status": "PAUSED",
  "healthStatus": "HEALTH_CHECK_UNAVAILABLE",
  "message": "Health evaluation service unavailable. Rollout paused for safety."
}
```

### Step 4 — Inspect Circuit Breaker state

```bash
curl http://localhost:8082/actuator/health | python3 -m json.tool
```

Look for `"circuitBreakers"` → `"healthEvaluationService"` → `"state": "OPEN"`

### Step 5 — Restart and watch recovery

```bash
docker compose start health-evaluation-service

# Wait 30 seconds (waitDurationInOpenState), then:
curl -X POST http://localhost:8082/api/v1/deployments/$DEP/advance
# CB transitions OPEN → HALF_OPEN → CLOSED, rollout resumes
```

---

## Kubernetes Deployment

### Prerequisites

```bash
# Install NGINX Ingress Controller (Minikube)
minikube addons enable ingress

# Or for kind/other clusters:
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.8.2/deploy/static/provider/cloud/deploy.yaml
```

### Deploy

```bash
# 1. Update image names in k8s/*.yaml — replace 'yourdockerhubusername' with your Docker Hub username

# 2. Apply all manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/databases.yaml
kubectl apply -f k8s/rabbitmq.yaml

# Wait for databases and RabbitMQ to be ready
kubectl wait --for=condition=ready pod -l app=rabbitmq -n releasepilot --timeout=60s

# 3. Deploy application services
kubectl apply -f k8s/release-management-deployment.yaml
kubectl apply -f k8s/health-evaluation-deployment.yaml
kubectl apply -f k8s/deployment-orchestration-deployment.yaml
kubectl apply -f k8s/notification-deployment.yaml

# 4. Deploy ingress
kubectl apply -f k8s/ingress.yaml

# 5. Verify all pods running
kubectl get pods -n releasepilot
```

### Kubernetes Self-Healing Demo

```bash
# Terminal 1 — watch pods
kubectl get pods -n releasepilot -w

# Terminal 2 — continuous health poll
while true; do
  curl -s http://$(minikube ip)/api/v1/health-eval/actuator/health 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('status','ERROR'))" 2>/dev/null || echo "UNAVAILABLE"
  sleep 1
done

# Terminal 3 — delete one health-evaluation pod
kubectl delete pod -l app=health-evaluation-service -n releasepilot --field-selector=status.phase=Running | head -1
# Or delete by name:
kubectl get pods -n releasepilot -l app=health-evaluation-service
kubectl delete pod <pod-name> -n releasepilot
```

**Expected outcome:** ReplicaSet detects pod count dropped to 1 (below desired 2), schedules a replacement. Terminal 2 shows at most a few seconds of UNAVAILABLE, then recovery. Terminal 1 shows the new pod reaching Running state.

---

## Push Images to Docker Hub

```bash
# Replace YOUR_USERNAME with your Docker Hub username

docker build -t YOUR_USERNAME/release-management-service:1.0.0 ./release-management-service
docker build -t YOUR_USERNAME/deployment-orchestration-service:1.0.0 ./deployment-orchestration-service
docker build -t YOUR_USERNAME/health-evaluation-service:1.0.0 ./health-evaluation-service
docker build -t YOUR_USERNAME/notification-service:1.0.0 ./notification-service

docker push YOUR_USERNAME/release-management-service:1.0.0
docker push YOUR_USERNAME/deployment-orchestration-service:1.0.0
docker push YOUR_USERNAME/health-evaluation-service:1.0.0
docker push YOUR_USERNAME/notification-service:1.0.0
```

Then update `image:` fields in all `k8s/*.yaml` files from `yourdockerhubusername` to `YOUR_USERNAME`.

---

## API Reference

### Release Management Service — :8081

| Method | Path | Description |
|---|---|---|
| GET | /api/v1/releases | List all releases |
| POST | /api/v1/releases | Create release |
| GET | /api/v1/releases/{id} | Get release by ID |
| PATCH | /api/v1/releases/{id}/status | Update status (DRAFT/ACTIVE/COMPLETED/ROLLED_BACK) |
| DELETE | /api/v1/releases/{id} | Delete DRAFT release |
| GET | /actuator/health | Health check |

### Deployment Orchestration Service — :8082

| Method | Path | Description |
|---|---|---|
| GET | /api/v1/deployments | List all deployments |
| POST | /api/v1/deployments | Create deployment for a release |
| GET | /api/v1/deployments/{id} | Get deployment details |
| POST | /api/v1/deployments/{id}/advance | Advance to next stage (calls Health Eval with CB) |
| POST | /api/v1/deployments/{id}/rollback | Force manual rollback |
| GET | /api/v1/deployments/{id}/stages | Stage history |
| GET | /actuator/health | Health check (includes CB state) |

### Health Evaluation Service — :8083

| Method | Path | Description |
|---|---|---|
| POST | /api/v1/health-eval/metrics | Inject simulated metrics |
| GET | /api/v1/health-eval/{deploymentId}/evaluate | Evaluate health |
| GET | /api/v1/health-eval/{deploymentId}/snapshot | Latest metrics snapshot |
| PUT | /api/v1/health-eval/thresholds | Update thresholds |
| GET | /actuator/health | Health check |

### Notification Service — :8084

| Method | Path | Description |
|---|---|---|
| GET | /api/v1/notifications | List all notifications |
| GET | /api/v1/notifications?deploymentId=X | Filter by deployment |
| GET | /api/v1/notifications/{id} | Get single notification |
| GET | /actuator/health | Health check |

---

## Circuit Breaker Configuration

Located in `deployment-orchestration-service/src/main/resources/application.yml`:

```yaml
resilience4j:
  circuitbreaker:
    instances:
      healthEvaluationService:
        slidingWindowSize: 5          # evaluate last 5 calls
        failureRateThreshold: 50      # open after 50% failures
        waitDurationInOpenState: 30s  # stay open for 30s before retry
        permittedNumberOfCallsInHalfOpenState: 2
        slowCallDurationThreshold: 3s
        slowCallRateThreshold: 50
```

Fallback: when CB is OPEN, deployment is set to PAUSED and a `deployment.paused` event is published to RabbitMQ.

---

## Project Structure

```
releasepilot/
├── release-management-service/     # Port 8081
├── deployment-orchestration-service/  # Port 8082 — CB here
├── health-evaluation-service/      # Port 8083 — kill for demos
├── notification-service/           # Port 8084 — RabbitMQ consumer
├── k8s/                            # All Kubernetes manifests
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── secret.yaml
│   ├── databases.yaml              # 4x PostgreSQL + PVCs
│   ├── rabbitmq.yaml
│   ├── release-management-deployment.yaml
│   ├── health-evaluation-deployment.yaml   # replicas: 2
│   ├── deployment-orchestration-deployment.yaml
│   ├── notification-deployment.yaml
│   └── ingress.yaml
├── docker-compose.yml
├── .env.example
└── README.md
```
