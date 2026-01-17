# Scaling Troubleshooting

This guide lists common auto-scaling failure modes and how to diagnose them.

## 1) HPA not scaling

### Symptoms
- Replica count stays fixed while load increases
- `kubectl describe hpa` shows `unknown` or `missing metrics`

### Checklist
1. Metrics Server available:
   ```bash
   kubectl get apiservice v1beta1.metrics.k8s.io
   kubectl top pods -n parts-finder
   ```
2. Resource requests set on deployments:
   ```bash
   kubectl get deploy parts-finder-api -n parts-finder -o yaml | grep -n "requests" -n
   ```
3. HPA metrics are valid:
   ```bash
   kubectl describe hpa parts-finder-api-hpa -n parts-finder
   ```
4. For **custom metrics**:
   - Confirm Prometheus is scraping `/metrics`
   - Confirm Prometheus Adapter exposes the metric:
     ```bash
     kubectl get --raw "/apis/custom.metrics.k8s.io/v1beta1" | head
     ```

## 2) Custom metrics missing

### Symptoms
- HPA shows `FailedGetPodsMetric` or `FailedGetExternalMetric`

### Checklist
- ServiceMonitor exists and selects the correct service labels (`app: parts-finder-api`, `app: parts-finder-worker`).
- The service exposes a `metrics` port and `/metrics` path.
- Prometheus Adapter has rules mapping Prometheus series to custom metrics names.

Files:
- `k8s/servicemonitor-custom-metrics.yaml`
- `k8s/prometheus-adapter-values.yaml`

## 3) Pods not scheduling (Pending)

### Symptoms
- Pods stuck in Pending
- Events show insufficient CPU/memory

### Checklist
1. Describe the pod:
   ```bash
   kubectl describe pod <pod> -n parts-finder
   ```
2. Check node capacity:
   ```bash
   kubectl top nodes
   kubectl describe nodes | grep -A3 "Allocated resources" -n
   ```
3. Cluster Autoscaler status:
   ```bash
   kubectl get deploy cluster-autoscaler -n kube-system
   kubectl logs -n kube-system deploy/cluster-autoscaler --tail=200
   ```

## 4) Cluster Autoscaler not scaling

### Symptoms
- Pending pods remain
- No new nodes appear

### Checklist
- IAM permissions for the cluster-autoscaler service account (IRSA on EKS)
- Node group names match the `--nodes=` arguments
- Autoscaler logs show discovery and scale-up attempts

## 5) Scaling thrashing / flapping

### Symptoms
- Frequent scale up/down
- Increased latency during reschedules

### Mitigations
- Increase `scaleDown.stabilizationWindowSeconds` (already 300s for prod baselines)
- Use more stable metrics (1m rates, longer windows)
- Reduce aggressive scale-up for noisy metrics
- Set conservative max surge/unavailable on Deployments

## 6) Application errors during scale

### Symptoms
- Increased 5xx during scaling events

Checklist
- Ensure readiness probe gates traffic until warmed up
- Enable terminationGracePeriodSeconds and handle SIGTERM to drain connections
- Ensure statelessness (or enable sticky sessions only when necessary)

## Helpful scripts

- `scripts/validate-scaling.sh`
- `scripts/check-hpa-status.sh`
- `scripts/load-test-scaling.sh`
- `scripts/scale-deployment.sh`
