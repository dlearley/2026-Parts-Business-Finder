# Load Balancing Guide (Phase 6.5)

This document describes load balancing strategies for the **2026 Parts Business Finder** platform.

## Architecture overview

```
Internet → AWS ALB → NGINX Ingress → parts-finder-api Service → API Pods
```

### Layer 1: AWS Application Load Balancer (ALB)

**Purpose:** External HTTPS termination, SSL certificate, basic routing.

**Terraform module:** `terraform/modules/load-balancer/alb.tf`

**Key features:**
- HTTP → HTTPS redirect (301)
- TLS 1.2+ with ACM certificate
- Target type: IP (for EKS ENI integration)
- Health checks: `/health`, 30s interval
- Sticky sessions: disabled (stateless)
- Algorithm: **least_outstanding_requests** for uneven traffic
- Access logs → S3

**Target group**
- Port: 3000 (API service)
- Draining: 30s graceful shutdown
- Health: 2 consecutive successes, 3 failures
- Timeout: 5s

### Layer 2: NGINX Ingress Controller

**Purpose:** In-cluster L7 routing, rate limiting, advanced policies.

**Helm values:** `k8s/ingress-nginx-values.yaml`

**Key config**:
- Replicas: 3 (HA)
- Keep-alive: 32 connections, 60s
- Rate limiting: 100 req/min (example), returns 429
- Timeouts: connect=5s, send=30s, read=30s
- Auto-scaling: 3–10 replicas at 80% CPU/memory

**Ingress rules:** `k8s/ingress-routing.yaml`

```yaml
host: api.parts-finder.com
paths:
  - path: /
    backend: parts-finder-api:3000
```

TLS is handled by cert-manager (cluster-issuer `letsencrypt-prod`).

## Traffic policies

### 1. Stateless API
Default: round-robin load balancing across API pods. No session stickiness needed.

### 2. Stateful sessions (optional)
If you need session affinity:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: parts-finder-api-sticky
spec:
  sessionAffinity: ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 10800  # 3 hours
```

Available manifest: `k8s/service-sticky-sessions.yaml`

### 3. Istio (optional)

For advanced L7 routing (A/B tests, traffic splitting), consider Istio.

Example: `k8s/destinationrule-traffic-policy.yaml`

- Connection pool limits: TCP=100, HTTP1=100 pending, HTTP2=1000 requests
- Outlier detection: eject pods with 5 consecutive 5xx errors (30s base)
- Consistent hashing cookie: `parts-finder-session`

## SSL/TLS

Two places:
1. **ALB → Ingress (optional internal TLS):**
   If you want end-to-end encryption, configure NGINX ingress SSL with a cluster-internal cert (e.g., cert-manager).

2. **Ingress → Pods:**
   Typically plain HTTP internally (less overhead). If security requires it, configure TLS on pods.

Current setup: ALB handles TLS, internal is HTTP.

## Rate limiting

NGINX ingress provides request rate limiting:

```yaml
nginx.ingress.kubernetes.io/rate-limit: "100"
nginx.ingress.kubernetes.io/rate-limit-status-code: "429"
```

This limits requests per IP address. For more advanced logic (per-user, per-API-key), implement in the application layer or API gateway.

## Health checks

| Layer | Endpoint | Interval |
|---|---|---|
| ALB | `/health` | 30s |
| Kubernetes | `/health` (livenessProbe) | 10s |
| Kubernetes | `/ready` (readinessProbe) | 5s |

Ensure API implements these endpoints and returns 200 when healthy.

## Troubleshooting

### No response from ALB

1. Check security group allows 80/443 from internet
2. Verify ALB target group has healthy targets
3. Check NGINX ingress service gets an external IP/hostname

```bash
kubectl get svc -n ingress-nginx
kubectl get ingress -n parts-finder
```

### 502/504 errors

- Check pod logs for crashes
- Verify target group health
- Increase timeouts if requests are slow

### Rate limiting triggered

- Review rate limit annotations in ingress
- Consider per-endpoint tuning
- Implement retry logic in clients (with backoff)

## Metrics

ALB metrics (CloudWatch):
- `RequestCount`
- `TargetResponseTime`
- `HTTPCode_Target_5XX_Count`
- `HealthyHostCount`, `UnHealthyHostCount`

NGINX metrics (Prometheus):
- `nginx_ingress_controller_requests`
- `nginx_ingress_controller_request_duration_seconds`

Dashboard: `monitoring/scaling-dashboard.json`
