---
title: Service Outage Runbook
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: critical
---

# Service Outage Runbook

## Detection & Confirmation
- **Alert**: `ServiceDown` or `EndpointUnreachable`.
- **Manual Verification**:
  - `curl -I https://api.example.com/health`
  - Check status page of cloud provider for regional outages.

## Immediate Triage Procedures
1. **Identify Scope**: Is it a single service, multiple services, or the entire cluster?
2. **Check Recent Changes**: Was there a deployment in the last 30 minutes?
3. **Internal Sync**: Join the `#incident-war-room` Slack channel.

## Communication Escalation
- **T+5 mins**: Post to `#ops-announcements` - "Investigating API outage".
- **T+15 mins**: Escalate to CTO/VP Eng if no resolution in sight.
- **T+20 mins**: Update external status page (e.g., Statuspage.io).

## Root Cause Investigation Steps
- **Check Pod Status**: `kubectl get pods -n production`
- **Check Events**: `kubectl get events -n production --sort-by='.lastTimestamp'`
- **Analyze Logs**: `kubectl logs -l app=api-service -n production --tail=200`
- **Check Ingress/LB**: Verify load balancer targets and ingress controller logs.

## Recovery Procedures

### Scenario A: Deployment Failure
- **Action**: Rollback to the last known stable version.
- `kubectl rollout undo deployment/api-service -n production`

### Scenario B: Resource Exhaustion
- **Action**: Scale up or increase resource limits (refer to Scaling SOP).

### Scenario C: Infrastructure Failure
- **Action**: If a node is unhealthy, cordon and drain:
  ```bash
  kubectl cordon <node-name>
  kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data
  ```

## Post-incident Review
- Complete the [Incident Report Template](../templates/incident-report.md) within 24 hours.
- Schedule a Post-Mortem meeting.
