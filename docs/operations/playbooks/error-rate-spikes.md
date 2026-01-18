---
title: Error Rate Spikes Playbook
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Error Rate Spikes Playbook

## Detection
- **Alert**: `ErrorRate_Increase` (> 2% increase in 1 minute).

## Investigation
1. **Log Grep**: `kubectl logs -l app=api-service --tail=500 | grep "ERROR"`.
2. **Sentry/Error Tracker**: Check for new issue groups.
3. **Correlation**: Did this coincide with a deployment or a third-party outage?

## Actions
1. **Rollback**: If triggered by a deployment, follow [Deployment SOP](../sops/deployment.md).
2. **Patch**: If a minor bug, push a hotfix.
3. **Feature Flag**: If related to a new feature, toggle it off in the configuration.
