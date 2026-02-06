# Health Checks

The API provides three health check endpoints to monitor the service status.

## Endpoints

### 1. Liveness Probe (`GET /health/live`)
- **Purpose**: Kubernetes use this to know when to restart a container.
- **Response**: `200 OK` with `{ "status": "live" }`.
- **Logic**: Returns success if the process is running.

### 2. Readiness Probe (`GET /health/ready`)
- **Purpose**: Kubernetes use this to know when a container is ready to start accepting traffic.
- **Response**: `200 OK` if all dependencies are healthy, `503 Service Unavailable` otherwise.
- **Checked Components**: Database, Redis.

### 3. Full Health Check (`GET /health`)
- **Purpose**: For manual inspection and detailed monitoring.
- **Response**: Detailed JSON including component status, system memory, and uptime.

## Integrating with Kubernetes

```yaml
livenessProbe:
  httpGet:
    path: /health/live
    port: 3000
  initialDelaySeconds: 5
  periodSeconds: 10
readinessProbe:
  httpGet:
    path: /health/ready
    port: 3000
  initialDelaySeconds: 10
  periodSeconds: 30
```
