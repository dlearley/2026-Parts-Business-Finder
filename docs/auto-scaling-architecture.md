# Auto-Scaling Architecture (Phase 6.5)

This repository provides Kubernetes and infrastructure manifests for **horizontal scaling (HPA)**, **vertical right-sizing (VPA)**, **cluster scaling (Cluster Autoscaler)**, and **ingress/load balancing**.

## Components

### 1) Horizontal Pod Autoscaler (HPA)

**Goal:** Adjust replica counts based on demand.

**Manifests**
- `k8s/hpa-api.yaml` (API)
- `k8s/hpa-worker.yaml` (Worker)

**API HPA (baseline)**
- Min/Max: **3–15**
- CPU: 70% average utilization
- Memory: 80% average utilization
- Custom metric (Pods): `http_requests_per_second` with target `1k` per pod
- Behavior:
  - Scale up: immediate, up to +100% or +4 pods per 15s
  - Scale down: 300s stabilization, up to -50% per 60s

**Worker HPA (baseline)**
- Min/Max: **2–10**
- CPU: 75% average utilization
- Custom metric (Pods): `job_queue_depth` with target `100` jobs per pod

#### Why custom metrics
Resource metrics (CPU/memory) are often *lagging indicators*. Request-rate and queue depth are usually better predictors of user-perceived load.

### 2) Custom Metrics plumbing (Prometheus → HPA)

To use `type: Pods` metrics in HPA:

1. Application exposes metrics on `/metrics` (Prometheus format).
2. Prometheus scrapes metrics (via ServiceMonitor).
3. **Prometheus Adapter** publishes selected metrics via the Kubernetes Custom Metrics API.
4. HPA reads those custom metrics.

**Manifests**
- `k8s/servicemonitor-custom-metrics.yaml`
- `k8s/prometheus-adapter-values.yaml` (example adapter rules)

### 3) Vertical Pod Autoscaler (VPA)

**Goal:** Right-size resource requests/limits automatically.

**Manifests**
- `k8s/vpa-api.yaml`
- `k8s/vpa-worker.yaml`

Notes:
- UpdateMode `Auto` will recreate pods to apply recommendations.
- VPA and HPA can conflict if both act on CPU; prefer using HPA for replicas and VPA for requests/limits with care.

### 4) Cluster Autoscaler

**Goal:** Add/remove nodes when pods can’t schedule or nodes are underutilized.

**Manifests**
- `k8s/cluster-autoscaler.yaml`
- `k8s/cluster-autoscaler-rbac.yaml`

The config is set up for AWS-style node groups:
- On-demand: `1:20:parts-finder-on-demand`
- Spot: `0:10:parts-finder-spot`

### 5) Environment policies

Environment-specific HPA variants live under:
- `k8s/overlays/dev/hpa-dev.yaml`
- `k8s/overlays/staging/hpa-staging.yaml`
- `k8s/overlays/production/hpa-production.yaml`

These are intended for Kustomize/Helm overlay usage to reduce cost in dev/staging and raise capacity in production.

## Operational best practices

- Always define **resource requests** on deployments; HPA uses them to compute utilization.
- Keep scale-up aggressive and scale-down conservative to prevent flapping.
- Add dashboards/alerts for:
  - HPA maxed out
  - excessive replica churn
  - pending pods (unschedulable)
  - failed cluster-autoscaler scale-ups

## Validation

See:
- `scripts/validate-scaling.sh`
- `scripts/check-hpa-status.sh`
- `scripts/load-test-scaling.sh`
- `tests/load-testing/scaling-test.js`
