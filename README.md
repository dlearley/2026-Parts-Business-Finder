# 2026 Parts Business Finder - Auto-Scaling & Load Balancing (Phase 6.5)

This repository implements comprehensive auto-scaling and load balancing for the Parts Business Finder platform on Kubernetes.

## Features

### Horizontal Pod Autoscaling (HPA)
- CPU, memory, and custom metric-based scaling
- Environment-specific configurations (dev, staging, production)
- Aggressive scale-up, conservative scale-down policies
- Custom metrics: HTTP requests/second, job queue depth

### Vertical Pod Autoscaling (VPA)
- Automatic resource request/limit optimization
- Prevents over-provisioning
- Reduces infrastructure costs

### Cluster Autoscaling
- Automatic node provisioning
- Support for on-demand and spot instances
- Intelligent node balancing

### Load Balancing
- AWS Application Load Balancer (ALB) with SSL/TLS
- NGINX Ingress Controller for advanced routing
- Health checks and traffic management
- Rate limiting and DDoS protection

## Repository Structure

```
.
├── k8s/
│   ├── hpa-api.yaml                      # API HPA configuration
│   ├── hpa-worker.yaml                   # Worker HPA configuration
│   ├── vpa-api.yaml                      # API VPA configuration
│   ├── vpa-worker.yaml                   # Worker VPA configuration
│   ├── cluster-autoscaler.yaml           # Cluster autoscaler deployment
│   ├── cluster-autoscaler-rbac.yaml      # RBAC for cluster autoscaler
│   ├── servicemonitor-custom-metrics.yaml # Prometheus service monitors
│   ├── ingress-nginx-values.yaml         # NGINX Ingress Helm values
│   ├── ingress-routing.yaml              # Ingress routing rules
│   ├── service-sticky-sessions.yaml      # Optional sticky sessions
│   ├── destinationrule-traffic-policy.yaml # Istio traffic policy (optional)
│   └── overlays/
│       ├── dev/hpa-dev.yaml              # Dev environment HPA
│       ├── staging/hpa-staging.yaml      # Staging environment HPA
│       └── production/hpa-production.yaml # Production environment HPA
├── terraform/
│   └── modules/
│       └── load-balancer/
│           ├── alb.tf                    # ALB configuration
│           ├── variables.tf              # Input variables
│           └── outputs.tf                # Output values
├── monitoring/
│   ├── prometheus-rules-scaling.yaml     # Prometheus recording rules
│   └── scaling-dashboard.json            # CloudWatch dashboard
├── scripts/
│   ├── scale-deployment.sh               # Manual scaling utility
│   ├── load-test-scaling.sh              # Load testing script
│   ├── check-hpa-status.sh               # HPA status checker
│   └── validate-scaling.sh               # Validation script
├── tests/
│   └── load-testing/
│       └── scaling-test.js               # k6 load testing scenarios
└── docs/
    ├── auto-scaling-architecture.md      # Architecture documentation
    ├── load-balancing.md                 # Load balancing guide
    └── scaling-troubleshooting.md        # Troubleshooting guide
```

## Quick Start

### Prerequisites

- Kubernetes 1.24+ cluster
- Metrics Server installed
- Prometheus and Prometheus Adapter configured
- kubectl configured
- (Optional) Helm 3.x for NGINX Ingress

### 1. Deploy Horizontal Pod Autoscalers

```bash
# Apply baseline HPA configurations
kubectl apply -f k8s/hpa-api.yaml
kubectl apply -f k8s/hpa-worker.yaml

# OR apply environment-specific configurations
kubectl apply -f k8s/overlays/production/hpa-production.yaml
```

### 2. Deploy Vertical Pod Autoscalers

```bash
# Note: Requires VPA CRDs and controller installed
kubectl apply -f k8s/vpa-api.yaml
kubectl apply -f k8s/vpa-worker.yaml
```

### 3. Deploy Cluster Autoscaler

```bash
# Create RBAC and deployment
kubectl apply -f k8s/cluster-autoscaler-rbac.yaml
kubectl apply -f k8s/cluster-autoscaler.yaml
```

### 4. Configure Load Balancer (Terraform)

```bash
cd terraform/modules/load-balancer
terraform init
terraform plan
terraform apply
```

### 5. Install NGINX Ingress Controller

```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update
helm install ingress-nginx ingress-nginx/ingress-nginx \
  -f k8s/ingress-nginx-values.yaml \
  --namespace ingress-nginx \
  --create-namespace
```

### 6. Apply Ingress Rules

```bash
kubectl apply -f k8s/ingress-routing.yaml
```

### 7. Deploy Monitoring

```bash
kubectl apply -f k8s/servicemonitor-custom-metrics.yaml
kubectl apply -f monitoring/prometheus-rules-scaling.yaml
```

## Validation

### Check HPA Status

```bash
./scripts/check-hpa-status.sh
```

### Validate Scaling Components

```bash
./scripts/validate-scaling.sh
```

### Run Load Tests

```bash
# Using wrk
./scripts/load-test-scaling.sh --url https://api.parts-finder.com

# Using k6
k6 run tests/load-testing/scaling-test.js
```

## Configuration

### HPA Thresholds

| Environment | Min Replicas | Max Replicas | CPU Target | Memory Target |
|-------------|--------------|--------------|------------|---------------|
| Dev         | 1            | 3            | 80%        | 85%           |
| Staging     | 2            | 8            | 75%        | 80%           |
| Production  | 5            | 20           | 70%        | 80%           |

### Scaling Behavior

- **Scale-up**: Immediate (0s stabilization), up to 100% increase per 15-30s
- **Scale-down**: Conservative (300s stabilization), up to 50% decrease per 60s

### Custom Metrics

Expose the following metrics via `/metrics` endpoint:

- `http_requests_per_second` - Request rate per pod
- `job_queue_depth` - Pending jobs in queue
- `db_connection_pool_utilization` - DB connection usage %
- `cache_hit_rate` - Cache efficiency %

## Monitoring

### Key Metrics

- Pod count (current, desired, min, max)
- CPU/Memory utilization
- HTTP request rate
- Scaling events
- Node count
- Pending pods

### Dashboards

- CloudWatch: `monitoring/scaling-dashboard.json`
- Prometheus: Configure using Grafana with `monitoring/prometheus-rules-scaling.yaml`

### Alerts

The following alerts are configured:

- HPA maxed out (5 minutes)
- HPA flapping (>10 changes in 15 minutes)
- Cluster Autoscaler failures
- Pods unschedulable (10 minutes)

## Troubleshooting

See [docs/scaling-troubleshooting.md](docs/scaling-troubleshooting.md) for detailed troubleshooting steps.

Common issues:
- HPA not scaling → Check Metrics Server
- Custom metrics missing → Verify Prometheus Adapter
- Pods pending → Check Cluster Autoscaler
- Scaling flapping → Adjust stabilization windows

## Scripts

All scripts are located in the `scripts/` directory:

```bash
# Manual scaling
./scripts/scale-deployment.sh --deployment parts-finder-api --replicas 10

# Check HPA status
./scripts/check-hpa-status.sh

# Load testing
./scripts/load-test-scaling.sh

# Validation
./scripts/validate-scaling.sh
```

## Documentation

- [Auto-Scaling Architecture](docs/auto-scaling-architecture.md)
- [Load Balancing Guide](docs/load-balancing.md)
- [Scaling Troubleshooting](docs/scaling-troubleshooting.md)

## Next Steps

- **Phase 6.6**: Cost optimization using scaling metrics
- **Phase 6.7**: Operational runbooks
- **Phase 7**: Security hardening

## License

MIT
