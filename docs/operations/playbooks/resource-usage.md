---
title: Resource Usage Playbook (CPU/Memory/Disk)
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Resource Usage Playbook

## CPU Usage Alerts
- **Threshold**: > 80% on Node or Pod.
- **Investigation**:
  1. Identify top processes: `kubectl top pods`.
  2. Check for runaway loops in code.
  3. Check for high traffic volume.
- **Action**:
  - Scale horizontally (add replicas).
  - Adjust CPU limits if it's a legitimate increase in workload.

## Memory Usage Alerts
- **Threshold**: > 85% on Pod.
- **Investigation**:
  - Check for memory leaks (see [Resource Exhaustion Runbook](../runbooks/resource-exhaustion.md)).
- **Action**:
  - Restart pod to clear memory.
  - Increase memory requests/limits.

## Disk Usage Alerts
- **Threshold**: > 80% on Persistent Volume or Node.
- **Investigation**:
  - Identify large files: `du -sh * | sort -h`.
  - Check log rotation settings.
- **Action**:
  - Delete temporary files/logs.
  - Expand Persistent Volume size in K8s manifest.
  - Apply: `kubectl apply -f pv.yaml`.
