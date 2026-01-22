# Quick Start Guide - Parts Finder 2026

## Prerequisites

- Node.js >= 18.0.0
- Docker and Kubernetes cluster (minikube, EKS, GKE, etc.)
- Redis cluster or standalone instance
- PostgreSQL database
- kubectl configured to access your cluster

## Local Development

### 1. Clone and Install

```bash
git clone <repository-url>
cd parts-finder-2026
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your configuration
```

### 3. Start Dependencies (Docker Compose)

```bash
# Create docker-compose.yml if needed for local Redis and PostgreSQL
docker-compose up -d
```

### 4. Build and Run

```bash
# Build TypeScript
npm run build

# Start the application
npm start

# Or run in development mode
npm run dev
```

### 5. Verify Health

```bash
curl http://localhost:3000/health
```

## Kubernetes Deployment

### 1. Create Namespace

```bash
kubectl create namespace parts-finder
```

### 2. Create Secrets

```bash
# Database credentials
kubectl create secret generic database-credentials \
  --from-literal=host=postgres.internal \
  --from-literal=port=5432 \
  --from-literal=database=parts_finder \
  --from-literal=username=app_user \
  --from-literal=password=secure_password \
  -n parts-finder

# Redis credentials
kubectl create secret generic redis-credentials \
  --from-literal=password=redis_password \
  -n parts-finder
```

### 3. Create ConfigMaps

```bash
kubectl create configmap redis-config \
  --from-literal=host=redis-cluster.internal \
  --from-literal=port=6379 \
  -n parts-finder
```

### 4. Deploy Application

```bash
# Deploy API
kubectl apply -f kubernetes/deployments/api-deployment.yaml

# Deploy workers
kubectl apply -f kubernetes/deployments/worker-deployment.yaml

# Deploy services
kubectl apply -f kubernetes/services/api-service.yaml

# Deploy HPA
kubectl apply -f kubernetes/hpa/

# Deploy cluster autoscaler
kubectl apply -f kubernetes/cluster-autoscaling/
```

### 5. Verify Deployment

```bash
# Check pods
kubectl get pods -n parts-finder

# Check HPA
kubectl get hpa -n parts-finder

# Check services
kubectl get svc -n parts-finder

# View logs
kubectl logs -l app=api -n parts-finder --tail=50
```

### 6. Access Application

```bash
# Get load balancer external IP
kubectl get svc api-service -n parts-finder

# Test health endpoint
curl http://<EXTERNAL-IP>/health
```

## Running Performance Tests

### Local Tests

```bash
# Install k6
brew install k6  # macOS
# or
sudo apt-get install k6  # Linux

# Run ramp-up test
npm run test:load

# Run spike test
npm run test:spike

# Run soak test (24 hours)
npm run test:soak
```

### Against Deployed Environment

```bash
# Set environment variables
export BASE_URL=https://api.partsfinder.com
export API_TOKEN=your_api_token

# Run tests
k6 run load-tests/ramp-up.js
```

## Monitoring Setup

### Deploy Prometheus

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install prometheus prometheus-community/kube-prometheus-stack -n monitoring
```

### Deploy Grafana Dashboard

```bash
# Import dashboard
kubectl create configmap grafana-dashboard \
  --from-file=monitoring/dashboards/performance-dashboard.json \
  -n monitoring

# Access Grafana
kubectl port-forward -n monitoring svc/prometheus-grafana 3000:80
# Open http://localhost:3000
```

### Configure Alerts

```bash
kubectl apply -f monitoring/alerts/prometheus-alerts.yaml
```

## Common Commands

### Scaling

```bash
# Manual scale
kubectl scale deployment/api --replicas=20 -n parts-finder

# View HPA status
kubectl get hpa -n parts-finder --watch
```

### Debugging

```bash
# Get pod logs
kubectl logs <pod-name> -n parts-finder

# Execute command in pod
kubectl exec -it <pod-name> -n parts-finder -- /bin/sh

# Port forward for local testing
kubectl port-forward <pod-name> 3000:3000 -n parts-finder
```

### Deployment Management

```bash
# Update image
kubectl set image deployment/api api=partsfinder/api:v1.2.3 -n parts-finder

# Check rollout status
kubectl rollout status deployment/api -n parts-finder

# Rollback
kubectl rollout undo deployment/api -n parts-finder

# View deployment history
kubectl rollout history deployment/api -n parts-finder
```

## Troubleshooting

### Pods Not Starting

```bash
# Check events
kubectl get events -n parts-finder --sort-by='.lastTimestamp'

# Describe pod
kubectl describe pod <pod-name> -n parts-finder

# Check logs
kubectl logs <pod-name> -n parts-finder
```

### High Memory Usage

```bash
# Check resource usage
kubectl top pods -n parts-finder

# Increase memory limit
kubectl set resources deployment/api \
  --limits=memory=2Gi \
  --requests=memory=1Gi \
  -n parts-finder
```

### HPA Not Scaling

```bash
# Check metrics server
kubectl get deployment metrics-server -n kube-system

# Check HPA status
kubectl describe hpa api-hpa -n parts-finder

# Verify resource requests are set
kubectl get deployment api -n parts-finder -o yaml | grep -A 5 resources
```

## Next Steps

1. Review comprehensive documentation in `/docs` directory
2. Set up monitoring dashboards
3. Configure CI/CD pipeline
4. Run load tests to validate performance
5. Tune HPA thresholds based on traffic patterns
6. Set up alerting and on-call rotation

## Support

- **Documentation**: See `/docs` directory
- **Implementation Summary**: See `IMPLEMENTATION-SUMMARY.md`
- **Issues**: Submit via GitHub Issues
- **Architecture**: See `docs/SCALING-ARCHITECTURE.md`

## Performance Targets

- Response time p50: < 100ms
- Response time p95: < 500ms
- Throughput: > 100,000 req/s
- Concurrent users: 10,000+
- Cache hit rate: > 85%
- Error rate: < 0.1%

Ready to scale! 🚀
