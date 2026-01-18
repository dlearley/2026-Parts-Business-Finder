---
title: On-Call Runbook
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# On-Call Runbook

## Shift Handoff Procedures
- **Time**: Every Monday at 10:00 AM local time.
- **Actions**:
  1. Review all incidents from the previous week.
  2. Brief the incoming on-call engineer on any ongoing issues or flaky alerts.
  3. Ensure the incoming engineer has active access to all necessary systems (PagerDuty, Cloud Console, VPN).

## Alert Acknowledgment & Response Times
- **P1 (Critical)**: Acknowledge within 5 mins, respond within 15 mins.
- **P2 (High)**: Acknowledge within 15 mins, respond within 30 mins.
- **P3 (Medium)**: Acknowledge within 1 hour, respond during business hours.

## Escalation Decision Trees
- **Can't fix within 30 mins?** -> Escalate to Secondary.
- **Is it a major outage?** -> Start Incident War Room and notify stakeholders.
- **Suspected Security Breach?** -> Notify Security Team immediately.

## Documentation Requirements
- All actions taken during an incident must be logged in the PagerDuty incident or the Slack war room.
- An RCA must be started for any P1 or P2 incident.

## Post-incident Debrief Process
- Held every Thursday for all incidents from the previous week.
- Focus on "Blameless" culture.
- Goal: Identify 1-3 actionable items to prevent recurrence.
