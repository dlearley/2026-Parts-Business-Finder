# Auto-scaling Configuration Guide

## Overview

This document covers the configuration and management of auto-scaling for the Parts Finder 2026 platform, including Horizontal Pod Autoscaler (HPA) and Cluster Autoscaler.

## Horizontal Pod Autoscaler (HPA)

### What is HPA?

HPA automatically scales the number of pods in a deployment based on observed metrics such as CPU utilization, memory usage, or custom metrics.

### HPA Architecture

```
┌─────────────────────────────────────────────────────────┐
│              Metrics Server / Prometheus                 │
│          (Collects CPU, Memory, Custom Metrics)         │
└────────────────────┬────────────────────────────────────┘
                     │
                     │ Query Metrics
                     ▼
┌─────────────────────────────────────────────────────────┐
│         Horizontal Pod Autoscaler Controller            │
│  (Calculates desired replicas based on target metrics)  │
└────────────────────┬────────────────────────────────────┘
                     │
                     │ Scale Up/Down
                     ▼
┌─────────────────────────────────────────────────────────┐
│                      Deployment                          │
│           (Manages pod replicas: 3-50 pods)             │
└─────────────────────────────────────────────────────────┘
```

## HPA Configurations

### API Pods HPA

**File**: `kubernetes/hpa/api-hpa.yaml`

```yaml
spec:
  minReplicas: 3
  maxReplicas: 50
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
  - type: Pods
    pods:
      metric:
        name: requests_per_second
      target:
        type: AverageValue
        averageValue: "1000"
```

**Scaling Behavior**:
- **Scale Up**: Aggressive (100% increase or 10 pods per 15 seconds)
- **Scale Down**: Conservative (50% decrease per 60 seconds with 5-minute stabilization)

**Rationale**:
- Quick scale-up for traffic spikes
- Slow scale-down to avoid flapping
- CPU at 70% to leave headroom for spikes
- Memory at 80% to maximize resource utilization

### Worker Pods HPA

**File**: `kubernetes/hpa/worker-hpa.yaml`

```yaml
spec:
  minReplicas: 5
  maxReplicas: 30
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 75
  - type: Pods
    pods:
      metric:
        name: queue_depth
      target:
        type: AverageValue
        averageValue: "100"
```

**Custom Metric**: Queue depth
- If average queue depth per pod > 100, scale up
- Allows scaling based on work backlog

### Cache Pods HPA

**File**: `kubernetes/hpa/cache-hpa.yaml`

```yaml
spec:
  minReplicas: 3
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 60
  - type: Pods
    pods:
      metric:
        name: cache_operations_per_second
      target:
        type: AverageValue
        averageValue: "5000"
```

**Rationale**:
- Lower CPU target (60%) for stable caching
- Scale based on cache operations
- Conservative scaling for stateful workload

## Custom Metrics for HPA

### Setting Up Custom Metrics

**1. Deploy Prometheus Adapter**:
```bash
kubectl apply -f https://github.com/kubernetes-sigs/prometheus-adapter/releases/latest/download/prometheus-adapter.yaml
```

**2. Configure Custom Metrics**:
```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: adapter-config
  namespace: monitoring
data:
  config.yaml: |
    rules:
    - seriesQuery: 'http_requests_total'
      resources:
        overrides:
          namespace: {resource: "namespace"}
          pod: {resource: "pod"}
      name:
        matches: "^(.*)_total"
        as: "${1}_per_second"
      metricsQuery: 'rate(<<.Series>>{<<.LabelMatchers>>}[1m])'
    
    - seriesQuery: 'queue_depth'
      resources:
        overrides:
          namespace: {resource: "namespace"}
          pod: {resource: "pod"}
      name:
        as: "queue_depth"
      metricsQuery: 'avg_over_time(<<.Series>>{<<.LabelMatchers>>}[1m])'
```

**3. Verify Custom Metrics**:
```bash
kubectl get --raw "/apis/custom.metrics.k8s.io/v1beta1" | jq .
```

## Cluster Autoscaler

### What is Cluster Autoscaler?

Cluster Autoscaler automatically adjusts the number of nodes in a cluster when:
- Pods fail to schedule due to insufficient resources
- Nodes are underutilized and pods can be rescheduled elsewhere

### Configuration

**File**: `kubernetes/cluster-autoscaling/cluster-autoscaler.yaml`

**Key Parameters**:
```yaml
- --scale-down-enabled=true
- --scale-down-delay-after-add=5m
- --scale-down-unneeded-time=10m
- --scale-down-utilization-threshold=0.7
- --max-node-provision-time=15m
```

**Parameters Explained**:
- `scale-down-enabled`: Allow removing underutilized nodes
- `scale-down-delay-after-add`: Wait 5 minutes after adding node before considering scale-down
- `scale-down-unneeded-time`: Node must be unneeded for 10 minutes before removal
- `scale-down-utilization-threshold`: Remove node if utilization < 70%
- `max-node-provision-time`: Fail scale-up if node not ready in 15 minutes

### Node Groups

**General Purpose** (t3.xlarge):
- Min: 3 nodes
- Max: 20 nodes
- Use: API pods, general workloads

**High Memory** (r5.2xlarge):
- Min: 2 nodes
- Max: 10 nodes
- Use: Redis cache, database replicas

**Compute Optimized** (c5.2xlarge):
- Min: 2 nodes
- Max: 15 nodes
- Use: Worker pods, batch processing

**Burstable** (t3.large):
- Min: 1 node
- Max: 10 nodes
- Use: Low-priority background jobs

### Node Affinity

**Assign pods to appropriate node types**:

```yaml
# API Pods - prefer general purpose nodes
affinity:
  nodeAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
    - weight: 100
      preference:
        matchExpressions:
        - key: workload-type
          operator: In
          values:
          - general

# Cache Pods - require high-memory nodes
affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
      - matchExpressions:
        - key: workload-type
          operator: In
          values:
          - memory-intensive
```

## Scaling Policies

### Scale-Up Policy

**Objective**: Respond quickly to increased load

**Strategy**:
- Multiple policies: Choose the one that scales fastest
- Percentage-based: Increase by 100% (double)
- Count-based: Add at least 10 pods
- Evaluation period: 15 seconds

**Example**:
```
Current: 10 pods, CPU: 85%
- Policy 1 (100%): Add 10 pods → 20 pods
- Policy 2 (10 pods): Add 10 pods → 20 pods
Result: Add 10 pods (both policies agree)
```

### Scale-Down Policy

**Objective**: Reduce resources conservatively to avoid flapping

**Strategy**:
- Multiple policies: Choose the one that scales slowest
- Percentage-based: Decrease by 50%
- Count-based: Remove at most 2 pods
- Stabilization window: 300 seconds (5 minutes)

**Example**:
```
Current: 20 pods, CPU: 30%
- Policy 1 (50%): Remove 10 pods → 10 pods
- Policy 2 (2 pods): Remove 2 pods → 18 pods
Result: Remove 2 pods (more conservative)
Wait 5 minutes before next scale-down
```

## Monitoring Auto-scaling

### Key Metrics

**HPA Metrics**:
```bash
kubectl get hpa -n parts-finder --watch
```

Output:
```
NAME      REFERENCE        TARGETS           MINPODS   MAXPODS   REPLICAS
api-hpa   Deployment/api   45%/70%, 60%/80%  3         50        12
```

**Cluster Autoscaler Metrics**:
```bash
kubectl logs -n kube-system deployment/cluster-autoscaler
```

### Grafana Dashboards

**HPA Dashboard Panels**:
1. Current vs Desired Replicas
2. CPU/Memory Utilization
3. Custom Metric Values
4. Scaling Events Timeline

**Cluster Autoscaler Dashboard Panels**:
1. Node Count Over Time
2. Node Utilization
3. Unschedulable Pods
4. Scale-Up/Down Events

## Troubleshooting

### HPA Not Scaling

**Problem**: HPA stuck at min replicas despite high load

**Diagnosis**:
```bash
# Check HPA status
kubectl describe hpa api-hpa -n parts-finder

# Check metrics availability
kubectl get --raw "/apis/metrics.k8s.io/v1beta1/namespaces/parts-finder/pods"

# Check resource requests/limits
kubectl describe pod <pod-name> -n parts-finder
```

**Common Causes**:
1. Missing resource requests in pod spec
2. Metrics server not running
3. Custom metrics not available
4. Target metric value incorrect

**Solutions**:
1. Add resource requests to deployments
2. Deploy/restart metrics-server
3. Verify Prometheus adapter configuration
4. Adjust target values

### Cluster Autoscaler Not Adding Nodes

**Problem**: Pods pending but no nodes added

**Diagnosis**:
```bash
# Check pending pods
kubectl get pods -n parts-finder | grep Pending

# Check autoscaler logs
kubectl logs -n kube-system deployment/cluster-autoscaler

# Check node group limits
kubectl describe configmap cluster-autoscaler-status -n kube-system
```

**Common Causes**:
1. Node group at max size
2. Cloud provider quota exceeded
3. Insufficient IAM permissions
4. Pod resource requests too large

**Solutions**:
1. Increase max node count
2. Request quota increase
3. Update IAM role
4. Adjust pod resource requests

### Flapping (Rapid Scale Up/Down)

**Problem**: Pods constantly being added and removed

**Diagnosis**:
```bash
# Check HPA events
kubectl describe hpa api-hpa -n parts-finder

# Monitor scaling events
kubectl get events -n parts-finder --sort-by='.lastTimestamp'
```

**Common Causes**:
1. Target metric too sensitive
2. Insufficient stabilization window
3. Resource limits too tight
4. Bursty traffic patterns

**Solutions**:
1. Increase target utilization threshold
2. Increase stabilization window
3. Add resource buffer
4. Implement request smoothing

## Best Practices

1. **Always set resource requests**: HPA requires resource requests to function
2. **Start conservative**: Begin with higher target utilization, tune down if needed
3. **Use stabilization windows**: Prevent flapping with appropriate stabilization
4. **Monitor scaling events**: Track when and why scaling occurs
5. **Test scaling behavior**: Simulate load to verify scaling works as expected
6. **Set appropriate limits**: Max replicas should handle peak load + buffer
7. **Use custom metrics**: Scale based on application-specific metrics when possible
8. **Combine multiple metrics**: Use both resource and custom metrics
9. **Plan for scale-up time**: Account for container startup time in capacity planning
10. **Cost optimization**: Right-size node groups and use spot instances where appropriate

## Performance Testing

### Test Scale-Up

```bash
# Generate load
kubectl run -i --tty load-generator --rm --image=busybox --restart=Never -- /bin/sh -c "while sleep 0.01; do wget -q -O- http://api-service; done"

# Watch scaling
watch kubectl get hpa,pods -n parts-finder
```

### Test Scale-Down

```bash
# Stop load and wait
# Monitor scale-down after stabilization window
watch kubectl get hpa,pods -n parts-finder
```

## Related Documentation

- [Scaling Architecture](./SCALING-ARCHITECTURE.md)
- [Load Balancing](./LOAD-BALANCING.md)
- [Performance Tuning](./PERFORMANCE-TUNING.md)
- [Monitoring Guide](./MONITORING.md)
