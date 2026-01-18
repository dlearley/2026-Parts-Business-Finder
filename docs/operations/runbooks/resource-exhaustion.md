---
title: Memory Leak / Resource Exhaustion Runbook
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: high
---

# Memory Leak / Resource Exhaustion Runbook

## Detection & Confirmation
- **Alert**: `PodOOMKilled` or `HighMemoryUsage`.
- **Symptom**: Increasing memory usage without returning to baseline, leading to restarts.

## Service Restart Procedures
If an immediate fix is needed:
```bash
kubectl rollout restart deployment/api-service -n production
```

## Heap Dump Analysis
To capture a heap dump (example for Node.js):
1. Connect to the pod: `kubectl exec -it <pod-name> -n production -- /bin/sh`.
2. Generate dump (if tools are installed): `node --v8-options | grep heap_snapshot`.
3. Copy dump to local: `kubectl cp <pod-name>:/app/heapdump.heapsnapshot ./dump.heapsnapshot`.

## Resource Utilization Investigation
1. **Prometheus Query**: `sum(container_memory_usage_bytes{pod=~"api-service-.*"}) by (pod)`.
2. **Identify Leak**: Look for a "sawtooth" pattern in memory charts.
3. **Check Code**: Look for global variables, unclosed streams, or large cached objects.

## Emergency Mitigation
- Increase memory limits in `deployment.yaml`.
- Set `max-old-space-size` for Node.js to a higher value but below the pod limit.

## Long-term Fixes Validation
- Deploy fix to staging.
- Run load tests for 4+ hours to monitor memory stability.
