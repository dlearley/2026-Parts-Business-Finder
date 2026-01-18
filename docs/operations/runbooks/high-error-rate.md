---
title: High Error Rate / 5xx Errors Runbook
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: high
---

# High Error Rate / 5xx Errors Runbook

## Detection
- **Alert**: `High5xxErrorRate` (e.g., > 5% of total traffic).
- **Dashboard**: Grafana "HTTP Error Rates" panel.

## Error Aggregation & Filtering
1. **Identify Source**: Use Sentry or ELK Stack (Kibana) to group errors.
2. **Filter by**:
   - URL path
   - User Agent
   - Region
   - Pod ID

## Log Analysis Procedures
Check for stack traces and error messages:
```bash
kubectl logs -l app=api-service -n production | grep "ERROR"
```
Common issues:
- `Connection timeout` (Downstream service or DB)
- `Memory leak / OOM`
- `Unhandled exception` (New code bug)

## Service Health Checks
Verify dependencies:
- Database connectivity
- Redis/Cache status
- Third-party API status (Check Stripe/Twilio status pages)

## Rollback Decision Criteria
- If the error rate spiked immediately after a deployment.
- If the root cause is not identified within 15 minutes.
- If the impact is on critical business flows (e.g., checkout).

## Communication Procedures
- Notify the engineering team in `#dev-alerts`.
- Keep the Customer Support team informed of the expected resolution time.
