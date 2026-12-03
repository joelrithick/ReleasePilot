# ReleasePilot

**Progressive Deployment Orchestration Platform**  
BITS Pilani WILP | M.Tech Software Engineering | Scalable Services | Assignment-2

---

## Overview

ReleasePilot automates blue/green and progressive deployments. Instead of deploying to 100% of traffic at once, it gradually rolls out a new release in stages (0% → 10% → 25% → 50% → 100%), evaluating service health at each stage. If error rate or latency exceeds configured thresholds, the system automatically rolls back — no manual intervention needed.

---

## Architecture

```
                    ┌─────────────────────────────────────────────┐
                    │          React Frontend  :5173              │
                    │     (Vite + Tailwind CSS dark theme)        │
                    └──────────────────┬──────────────────────────┘
                                       │ HTTP
                    ┌──────────────────▼──────────────────────────┐
                    │          NGINX API Gateway  :8080           │
                    │     Single entry point — routes by path     │
                    └──┬──────────────┬──────────────┬──────────┬─┘
                       │              │              │          │
              /releases│   /deploys   │  /health-eval│  /notif  │
                       ▼              ▼              ▼          ▼
              ┌──────────────┐ ┌──────────────┐ ┌──────────┐ ┌──────────────┐
              │   Release    │ │  Deployment  │ │  Health  │ │ Notification │
              │  Management  │ │Orchestration │ │Evaluation│ │   Service    │
              │    :8081     │ │    :8082     │ │  :8083   │ │    :8084     │
              │              │ │              │ │          │ │              │
              │  CRUD for    │ │ Advance/Roll │ │ Ingest + │ │  Consumes    │
              │  releases    │◄┤ back stages  │►│ evaluate │ │  RabbitMQ    │
              │              │ │ Circuit Brkr │ │ metrics  │ │  events      │
              └──────┬───────┘ └──────┬───────┘ └────┬─────┘ └──────┬───────┘
                     │               │               │              │
              ┌──────▼───────┐       │               │              │
              │  PostgreSQL  │  ┌────▼────────┐ ┌───▼──────┐ ┌────▼─────────┐
              │  releases_db │  │ PostgreSQL  │ │PostgreSQL│ │ PostgreSQL   │
              └──────────────┘  │deployments_│ │health_db │ │notifications │
                                │     db     │ │          │ │     _db      │
                                └────────────┘ └──────────┘ └──────────────┘

                    ┌───────────────────────────────────────────────┐
                    │             RabbitMQ  :5672                   │
                    │   Exchange: releasepilot.events (topic)       │
                    │                                               │
                    │  deployment.stage.advanced ──► notification   │
                    │  deployment.rolled_back    ──► notification   │
                    │  deployment.paused         ──► notification   │
                    │  deployment.completed      ──► notification   │
                    └───────────────────────────────────────────────┘
```

**Service-to-Service Communication:**

| From | To | Protocol | Reason |
|---|---|---|---|
| Deployment Orchestration | Release Management | REST (sync) | Verify release exists before creating deployment |
| Deployment Orchestration | Health Evaluation | REST (sync) + Circuit Breaker | Need health result before deciding to advance/rollback |
| Deployment Orchestration | Notification | RabbitMQ (async) | Fire-and-forget event — notification doesn't block rollout |

---

## Services

| Service | Port | Database | Responsibility |
|---|---|---|---|
| release-management-service | 8081 | PostgreSQL `releases_db` | Create and track software releases (DRAFT→ACTIVE→COMPLETED) |
| deployment-orchestration-service | 8082 | PostgreSQL `deployments_db` | Drive rollout stages, evaluate health, trigger rollback |
| health-evaluation-service | 8083 | PostgreSQL `health_db` | Ingest simulated metrics, evaluate against thresholds |
| notification-service | 8084 | PostgreSQL `notifications_db` | Consume RabbitMQ events, store notifications |

---

## Core Microservices Principle: Database-per-Service

**What it means:** Each microservice owns its own dedicated PostgreSQL database. No service reads or writes another service's database directly.

**Why it matters:**
- Services can be deployed, scaled, and failed independently without affecting each other's data
- Each team can choose the best schema and even database technology for their domain
- Prevents tight coupling that would make the system behave as a distributed monolith

**How it is implemented:** Four separate PostgreSQL containers (`releases-db`, `deployments-db`, `health-db`, `notifications-db`). The `deployment-orchestration-service` retrieves release data by calling `release-management-service` over HTTP — it never queries the releases database directly.

**How it is demonstrated:** Inspect `docker-compose.yml` — four independent DB containers with separate volumes. No service has an `environment` variable pointing to another service's database.

---

## Architectural Components

### 1. API Gateway (NGINX)
Routes all external traffic through a single entry point on port 8080. Clients never call individual service ports directly.

```
/api/v1/releases     → release-management-service:8081
/api/v1/deployments  → deployment-orchestration-service:8082
/api/v1/health-eval  → health-evaluation-service:8083
/api/v1/notifications→ notification-service:8084
/actuator/circuitbreakers → deployment-orchestration-service:8082
```

### 2. Message Queue (RabbitMQ)
Topic exchange `releasepilot.events`. Deployment Orchestration publishes events; Notification Service subscribes with routing key `deployment.#`. This decouples the two services — a slow or failed notification service never blocks a deployment.

### 3. Circuit Breaker (Resilience4j)
Wraps the HTTP call from Deployment Orchestration to Health Evaluation. Configuration:

```yaml
slidingWindowSize: 5
failureRateThreshold: 50        # opens at 50% failure rate
waitDurationInOpenState: 30s    # stays open 30s before probing
permittedNumberOfCallsInHalfOpenState: 2
```

States: CLOSED (normal) → OPEN (health service down, rollout paused) → HALF_OPEN (probing) → CLOSED (recovered)

### 4. Kubernetes DNS Service Discovery
Services discover each other using Kubernetes DNS names (`release-management-service`, `health-evaluation-service`) configured in a ConfigMap. No hardcoded IPs or service registry needed.

---

## Three Architecture Decisions

### Decision 1: Synchronous REST for health evaluation, Async RabbitMQ for notifications

**Decision:** Health evaluation uses synchronous REST; notifications use async RabbitMQ.

**Justification:** The deployment orchestration service needs the health check result *before* it can decide whether to advance or rollback — this requires a synchronous call. Notifications, however, do not affect the deployment outcome. Making them async means a slow or failed notification service never blocks a deployment from proceeding.

**Trade-off:** Synchronous calls create a dependency on Health Evaluation availability — mitigated by the Circuit Breaker.

---

### Decision 2: Circuit Breaker with PAUSE (not auto-rollback) on health service unavailability

**Decision:** When the Health Evaluation Service is unreachable, the deployment is PAUSED rather than automatically rolled back.

**Justification:** A missing health check is not the same as a *bad* health check. Rolling back automatically when the monitoring system is down would cause false rollbacks during infrastructure maintenance. PAUSE is safer — the deployment holds position until health data is available again.

**Trade-off:** A stuck deployment requires manual intervention if health service stays down. This is acceptable for safety-critical deployment systems.

---

### Decision 3: Simulated metrics instead of real infrastructure integration

**Decision:** Health Evaluation accepts injected simulated metrics via API rather than scraping Prometheus or reading APM data.

**Justification:** Integrating real APM systems (Prometheus, Datadog) would require production infrastructure and add significant setup complexity outside the scope of this assignment. Simulated metrics cleanly demonstrate the same decision logic — the threshold comparison and rollback trigger work identically regardless of metric source.

**Trade-off:** In a real production system, metrics would be scraped automatically. The current design makes it easy to swap the ingestion source without changing the evaluation or rollback logic.

---

## Docker

### Dockerfile Strategy

All four services use identical two-stage builds:

```dockerfile
# Stage 1: Build — full JDK + Maven to compile
FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn clean package -DskipTests -q

# Stage 2: Runtime — JRE only, no build tools
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
EXPOSE 808x
ENTRYPOINT ["java", "-jar", "app.jar"]
```

**Why `eclipse-temurin:21-jre-alpine`:**
- Alpine base = minimal attack surface, ~180MB runtime image vs ~600MB full JDK
- JRE only = no compiler, no javac, no Maven in production container
- Official Adoptium image = well-maintained, long-term support

### Before Docker vs. After Docker

| Concern | Without Docker | With Docker Compose |
|---|---|---|
| **Setup** | Install Java 21, Maven, PostgreSQL × 4, RabbitMQ manually on each machine | `docker compose up --build` — one command |
| **Dependencies** | Each developer installs and configures their own DB instances | Containers start with correct DB, user, password from `.env` |
| **Consistency** | "Works on my machine" — different Java versions, DB versions | Identical environment across dev, CI, demo |
| **Networking** | Manual port management, localhost conflicts | Isolated bridge network, DNS names |
| **Startup order** | Manual — start DBs, wait, start RabbitMQ, wait, start services | `healthcheck` + `depends_on: condition: service_healthy` |
| **Deployment time** | 30–60 min first-time setup | ~3 min (`docker compose up`) |
| **Teardown** | Stop 9 processes, delete 4 DBs | `docker compose down -v` |

### Docker Hub Images

```
joelrithick/releasepilot-release-management-service:1.0.1
joelrithick/releasepilot-deployment-orchestration-service:1.0.1
joelrithick/releasepilot-health-evaluation-service:1.0.1
joelrithick/releasepilot-notification-service:1.0.1
```

---

## Quick Start

### Docker Compose (recommended)

```bash
git clone https://github.com/joelrithick/ReleasePilot.git
cd ReleasePilot
cp .env.example .env
docker compose up -d

# Verify all healthy
curl http://localhost:8080/
# → {"service":"ReleasePilot API Gateway","status":"UP"}
```

**Frontend:** `cd frontend && npm install && npm run dev` → open http://localhost:5173

**RabbitMQ UI:** http://localhost:15672 (guest / guest)

### Kubernetes

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/databases.yaml
kubectl apply -f k8s/rabbitmq.yaml

# Wait for infrastructure
kubectl wait --for=condition=ready pod -l app=rabbitmq -n releasepilot --timeout=120s

kubectl apply -f k8s/release-management-deployment.yaml
kubectl apply -f k8s/health-evaluation-deployment.yaml
kubectl apply -f k8s/deployment-orchestration-deployment.yaml
kubectl apply -f k8s/notification-deployment.yaml
kubectl apply -f k8s/ingress.yaml

kubectl get pods -n releasepilot
```

---

## Demo Scenarios

### Scenario A — Progressive Deployment (Healthy)

```bash
# 1. Inject healthy metrics
curl -X POST http://localhost:8080/api/v1/health-eval/metrics \
  -H "Content-Type: application/json" \
  -d '{"deploymentId":"dep-1","errorRate":0.5,"avgLatencyMs":150}'

# 2. Create release
RELEASE_ID=$(curl -s -X POST http://localhost:8080/api/v1/releases \
  -H "Content-Type: application/json" \
  -d '{"name":"payment-service","version":"2.1.0","description":"New gateway"}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

# 3. Create deployment
DEP_ID=$(curl -s -X POST http://localhost:8080/api/v1/deployments \
  -H "Content-Type: application/json" \
  -d "{\"releaseId\":\"$RELEASE_ID\"}" \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

# 4. Advance through stages (run 4 times for 10%→25%→50%→100%)
curl -s -X POST http://localhost:8080/api/v1/deployments/$DEP_ID/advance | python3 -m json.tool
```

### Scenario B — Automatic Rollback

```bash
# Inject bad metrics
curl -X POST http://localhost:8080/api/v1/health-eval/metrics \
  -H "Content-Type: application/json" \
  -d "{\"deploymentId\":\"$DEP_ID\",\"errorRate\":8.5,\"avgLatencyMs\":3200}"

# Next advance triggers automatic rollback
curl -s -X POST http://localhost:8080/api/v1/deployments/$DEP_ID/advance | python3 -m json.tool
# → {"status":"ROLLED_BACK","reason":"ERROR_RATE_EXCEEDED","currentPercentage":0}

# Check rollback notification
curl -s http://localhost:8080/api/v1/notifications | python3 -m json.tool
```

### Scenario C — Circuit Breaker

```bash
# 1. Stop health-evaluation-service
docker compose stop health-evaluation-service

# 2. Create new deployment and fire advance requests
NEW_DEP=$(curl -s -X POST http://localhost:8080/api/v1/deployments \
  -H "Content-Type: application/json" \
  -d "{\"releaseId\":\"$RELEASE_ID\"}" \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

for i in 1 2 3 4 5; do
  echo "Request $i:"
  curl -s -X POST http://localhost:8080/api/v1/deployments/$NEW_DEP/advance \
    | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  health={d[\"healthStatus\"]} status={d[\"status\"]}')"
done

# 3. Check circuit breaker state (should be OPEN)
curl -s http://localhost:8080/actuator/circuitbreakers | python3 -m json.tool

# 4. Restart health service
docker compose start health-evaluation-service

# 5. Wait 30s, then advance — circuit recovers OPEN→HALF_OPEN→CLOSED
sleep 30
curl -s -X POST http://localhost:8080/api/v1/deployments/$NEW_DEP/advance | python3 -m json.tool
curl -s http://localhost:8080/actuator/circuitbreakers | python3 -m json.tool
```

### Scenario D — Kubernetes Self-Healing

```bash
# Terminal 1: Watch pods
kubectl get pods -n releasepilot -w

# Terminal 2: Delete one deployment-orchestration pod
kubectl get pods -n releasepilot -l app=deployment-orchestration-service
kubectl delete pod <pod-name> -n releasepilot

# Observe:
# - Deleted pod enters Terminating state
# - ReplicaSet immediately schedules a replacement
# - New pod reaches Running state within ~60s
# - kubectl get pods shows 2/2 Running again

# Terminal 3: Service stays available during replacement
while true; do
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost/api/v1/deployments 2>/dev/null || echo "unavailable"
  sleep 2
done
```

---

## Kubernetes Architecture

```
Namespace: releasepilot
│
├── ConfigMap: releasepilot-config
│   └── RABBITMQ_HOST, HEALTH_EVAL_URL, RELEASE_MGMT_URL
│
├── Secret: releasepilot-secret
│   └── DB_USER, DB_PASSWORD, RABBITMQ_PASSWORD
│
├── StatefulSet: rabbitmq (replicas: 1)
│   └── Service: rabbitmq-service (ports 5672, 15672)
│
├── Deployment: releases-db (replicas: 1) + PVC
│   └── Service: releases-db-service
├── Deployment: deployments-db (replicas: 1) + PVC
│   └── Service: deployments-db-service
├── Deployment: health-db (replicas: 1) + PVC
│   └── Service: health-db-service
├── Deployment: notifications-db (replicas: 1) + PVC
│   └── Service: notifications-db-service
│
├── Deployment: release-management-service (replicas: 1)
│   └── Service: release-management-service (ClusterIP :8081)
├── Deployment: health-evaluation-service (replicas: 2) ← self-healing demo
│   └── Service: health-evaluation-service (ClusterIP :8083)
├── Deployment: deployment-orchestration-service (replicas: 2) ← self-healing demo
│   └── Service: deployment-orchestration-service (ClusterIP :8082)
├── Deployment: notification-service (replicas: 1)
│   └── Service: notification-service (ClusterIP :8084)
│
└── Ingress: releasepilot-ingress (nginx)
    ├── /api/v1/releases     → release-management-service:8081
    ├── /api/v1/deployments  → deployment-orchestration-service:8082
    ├── /api/v1/health-eval  → health-evaluation-service:8083
    └── /api/v1/notifications→ notification-service:8084
```

Service discovery uses **Kubernetes DNS** — no service registry needed. When Deployment Orchestration calls `http://health-evaluation-service:8083`, Kubernetes resolves the DNS name to the Service's ClusterIP, which load-balances across all healthy replicas.

---

## API Reference

### Release Management — :8081

| Method | Path | Description |
|---|---|---|
| GET | /api/v1/releases | List all releases |
| POST | /api/v1/releases | Create release `{name, version, description}` |
| GET | /api/v1/releases/{id} | Get by ID |
| PATCH | /api/v1/releases/{id}/status | Update status `{status: DRAFT\|ACTIVE\|COMPLETED}` |
| DELETE | /api/v1/releases/{id} | Delete |
| GET | /actuator/health | Health check |

### Deployment Orchestration — :8082

| Method | Path | Description |
|---|---|---|
| GET | /api/v1/deployments | List all deployments |
| POST | /api/v1/deployments | Create `{releaseId}` |
| GET | /api/v1/deployments/{id} | Get by ID |
| POST | /api/v1/deployments/{id}/advance | Advance stage (calls Health Eval with CB) |
| POST | /api/v1/deployments/{id}/rollback | Force manual rollback |
| GET | /api/v1/deployments/{id}/stages | Stage history |
| GET | /actuator/health | Health + circuit breaker state |
| GET | /actuator/circuitbreakers | Circuit breaker metrics |

### Health Evaluation — :8083

| Method | Path | Description |
|---|---|---|
| POST | /api/v1/health-eval/metrics | Inject metrics `{deploymentId, errorRate, avgLatencyMs}` |
| GET | /api/v1/health-eval/metrics | All metrics history |
| GET | /api/v1/health-eval/{id}/metrics | Metrics for one deployment |
| GET | /api/v1/health-eval/{id}/evaluate | Evaluate health (HEALTHY/UNHEALTHY) |
| GET | /api/v1/health-eval/{id}/snapshot | Latest metrics snapshot |
| GET | /api/v1/health-eval/thresholds | Current thresholds |
| PUT | /api/v1/health-eval/thresholds | Update `{maxErrorRate, maxLatencyMs}` |
| GET | /actuator/health | Health check |

### Notification — :8084

| Method | Path | Description |
|---|---|---|
| GET | /api/v1/notifications | All notifications (newest first) |
| GET | /api/v1/notifications/unread | Unread only |
| GET | /api/v1/notifications?deploymentId=X | Filter by deployment |
| GET | /api/v1/notifications/{id} | Get single |
| PATCH | /api/v1/notifications/{id}/read | Mark one read |
| PATCH | /api/v1/notifications/read-all | Mark all read |
| GET | /actuator/health | Health check |

---

## GitHub

https://github.com/joelrithick/ReleasePilot

## Docker Hub

```
joelrithick/releasepilot-release-management-service:1.0.1
joelrithick/releasepilot-deployment-orchestration-service:1.0.1
joelrithick/releasepilot-health-evaluation-service:1.0.1
joelrithick/releasepilot-notification-service:1.0.1
```
