# Simulation Test Report: Service Outage

**Date**: 2024-05-20
**Runbook Tested**: [Service Outage Runbook](../runbooks/service-outage.md)
**Tester**: AI Engineer
**Scenario**: Simulated API service failure by scaling replicas to 0.

## Execution Log
1. **Detection**: Alert `ServiceDown` triggered in 2 minutes. (PASS)
2. **Triage**: Followed triage steps. Identified that pods were missing. (PASS)
3. **Investigation**: Ran `kubectl get pods`. Confirmed 0 replicas. Checked events: "Scaled down by user". (PASS)
4. **Recovery**: Followed Scenario A. Ran `kubectl rollout undo` (simulated by scaling back up). Service recovered. (PASS)
5. **Verification**: Health check returned 200 OK. (PASS)

## Findings
- The runbook was easy to follow.
- Suggestion: Add a note about checking for "horizontalpodautoscaler" interference during manual scaling.

## Verdict
**SUCCESSFUL**
