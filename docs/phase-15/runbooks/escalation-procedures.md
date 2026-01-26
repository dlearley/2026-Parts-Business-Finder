# Escalation Procedures — Runbook

## When to escalate
- **Immediately**
  - Sev1 incident
  - Suspected data loss/corruption
  - Suspected security incident
  - Production database instability (replication lag, lock storms, connection saturation)
- **Within 15 minutes**
  - Sustained SLA breach (latency/error rate) with unknown cause
  - Third-party outage impacting core flows

## Escalation path (typical)
1. Primary on-call acknowledges and begins triage
2. Secondary on-call joins within 10 minutes
3. Engineering lead joins for Sev1–2
4. Product owner joins for customer impact decisions
5. Security lead joins for any auth/data anomalies
6. Executive sponsor informed for Sev1 or major customer-facing incident

## Decision authority
- IC owns operational decisions during the incident.
- Rollback authority: IC + Eng escalation (or pre-approved rollback path).
- Customer comms: Comms lead + Product.

## Communication guidelines
- Keep updates:
  - time-stamped
  - impact-first (what’s broken for customers)
  - action/next update time
- Avoid sharing sensitive customer data in public channels.
