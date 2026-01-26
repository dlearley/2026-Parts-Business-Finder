# Incident Response — Runbook

## Severity scale (1–4)
- **Sev1**: Complete outage, data loss risk, security breach, or severe platform degradation.
- **Sev2**: Major feature broken, significant customer impact, SLA at immediate risk.
- **Sev3**: Partial degradation, limited scope/customer set, workaround exists.
- **Sev4**: Minor issue, cosmetic, or documentation.

## Targets
- **Acknowledge**: <5 minutes (alerts)
- **Stakeholder updates**: every 15 minutes for Sev1–2
- **MTTR**: <1 hour for Sev1; <4 hours for Sev2 (goal)

## Roles during an incident
- **Incident Commander (IC):** coordination, priorities, decision-making.
- **Primary investigator:** technical lead driving diagnosis.
- **Secondary investigator:** parallel hypothesis testing.
- **Comms lead:** status page + customer/leadership updates.
- **Scribe:** timeline, decisions, artifacts.

## Workflow
### 1) Declare and start the incident
- Open an incident channel/bridge.
- Assign roles (IC, comms, scribe).
- Create incident record (see `../logs/incident-log.template.csv`).

### 2) Initial triage (first 10 minutes)
- Confirm scope: which services/regions/customers.
- Check:
  - Error rate (4xx/5xx)
  - Latency p95/p99
  - Saturation: CPU/memory/DB connections/queue depth
  - Recent deploys, config changes, incidents
- Decide severity and customer impact statement.

### 3) Mitigation (stabilize first)
Prioritize reversible actions:
- Roll back the last deploy
- Disable feature flag
- Scale out / increase capacity
- Rate limit / shed non-critical load
- Switch to degraded mode / failover

### 4) Communications
- Internal: time-stamped updates every 15 minutes (Sev1–2).
- External (if customer impact):
  - Post status page update
  - Provide ETA if credible; otherwise provide next update time

### 5) Resolution and close-out
- Confirm recovery via dashboards and synthetic checks.
- Update status page to “resolved”.
- Schedule post-incident review (PIR) for Sev1–2.

## Post-incident review (Sev1–2)
Capture:
- Timeline
- Root cause and contributing factors
- Detection gaps
- Action items (prevention + faster detection)
- Runbook improvements

Use the summary template: `../templates/incident-summary-report.md`.
