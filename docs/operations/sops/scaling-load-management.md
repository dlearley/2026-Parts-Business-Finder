---
title: Scaling & Load Management SOP
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: medium
---

# Scaling & Load Management SOP

## Purpose
Procedures for managing system capacity through horizontal and vertical scaling to maintain performance during varying load conditions.

## Scaling Decision Criteria

### Horizontal Scaling (Adding Replicas)
- **CPU Utilization**: Consistent > 70% across replicas.
- **Memory Utilization**: Consistent > 80% across replicas.
- **Request Latency**: P95 latency increases by > 50% from baseline.
- **Queue Depth**: Message queue size growing steadily.

### Vertical Scaling (Increasing Resources)
- Single instance bottleneck (e.g., database).
- Frequent OOM (Out of Memory) kills despite low average memory usage (indicates spike needs).

## Step-by-Step Scaling Procedures

### 1. Manual Horizontal Scaling (K8s)
To increase the number of API replicas:
```bash
kubectl scale deployment/api-service --replicas=10 -n production
```

### 2. Automated Scaling (HPA)
Verify HPA configuration:
```bash
kubectl get hpa -n production
```
To update thresholds:
```bash
kubectl patch hpa api-service -n production --patch '{"spec":{"targetCPUUtilizationPercentage":60}}'
```

### 3. Vertical Scaling
Update resource limits in the deployment manifest or via patch:
```bash
kubectl set resources deployment/api-service -n production --limits=cpu=1000m,memory=2Gi --requests=cpu=500m,memory=1Gi
```

## Resource Monitoring During Scaling
- Monitor **Grafana Pod Dashboard** for replica count and resource usage.
- Monitor **Cloud Provider Console** (AWS/GCP/Azure) for underlying node scaling (Cluster Autoscaler).
- Check **Load Balancer** metrics for healthy host counts.

## Load Balancer Configuration Updates
If adding new node pools or changing ingress controllers:
1. Update Terraform/CloudFormation templates.
2. Apply changes: `terraform apply`.
3. Verify target groups show "Healthy" status for all instances.

## Post-Scaling Verification
- [ ] Confirm `kubectl get pods -n production` shows desired number of running pods.
- [ ] Verify CPU/Memory usage has stabilized.
- [ ] Check response times to ensure they have returned to baseline.
