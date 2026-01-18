---
title: Infrastructure Troubleshooting Guide
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Infrastructure Troubleshooting Guide

## Kubernetes Cluster Diagnostics
1. **Cluster Health**: `kubectl get nodes`.
2. **Component Status**: `kubectl get componentstatuses` (if accessible).
3. **API Server Latency**: Monitor `apiserver_request_duration_seconds` in Prometheus.

## Node Health Verification
- Check for `Ready` status and `Taints`.
- `kubectl describe node <node-name>`.
- Check Disk Pressure, Memory Pressure, and PID Pressure.

## Pod Restart Investigation
1. **Exit Code**: `kubectl get pod <pod-name> -o yaml` -> check `lastState.exitCode`.
   - `137`: OOM Killed or SIGKILL.
   - `143`: SIGTERM (graceful shutdown).
   - `1`: Application crash.
2. **Previous Logs**: `kubectl logs <pod-name> --previous`.

## Network Connectivity Testing
- **Pod to Pod**: `kubectl exec <pod-a> -- ping <pod-b-ip>`.
- **Pod to Service**: `kubectl exec <pod-a> -- curl <service-name>`.
- **External**: `kubectl exec <pod-a> -- curl google.com`.

## Storage Availability Checks
- Check PVC status: `kubectl get pvc`.
- Check PV binding: `kubectl get pv`.
- Check storage class health in the cloud console.
