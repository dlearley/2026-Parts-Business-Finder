# Incident Response Playbook

## Severity levels

- **Low**: Minimal user impact; fix in normal cycle.
- **Medium**: Degradation for a subset of users.
- **High**: Significant impact; prioritize immediately.
- **Critical**: Outage or data integrity risk; page on-call.

## Response procedures

1. **Acknowledge** the alert.
2. **Triage**: identify affected endpoints/users, time window.
3. **Mitigate**: rollback / disable feature / rate-limit.
4. **Communicate**: status update cadence (every 15–30 min for high/critical).
5. **Resolve** and validate via health endpoints + metrics.
6. **Post-incident**: create post-mortem and action items.

## Rollback procedures

- Redeploy last known good release.
- Confirm `GET /api/health/ready` returns 200.
- Monitor error rate and latency for 15 minutes.

## Escalation matrix

- Critical: PagerDuty + Slack + SMS.
- High: Slack + Email.
- Medium: Slack.
- Low: Ticket.
