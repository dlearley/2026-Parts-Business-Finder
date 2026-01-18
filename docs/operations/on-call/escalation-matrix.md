---
title: Escalation Matrix
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Escalation Matrix

## Contact Procedures

### 1. Primary On-Call (Level 1)
- **Method**: PagerDuty / Phone call.
- **Responsibility**: Initial triage and resolution attempt.

### 2. Secondary On-Call (Level 2)
- **Method**: PagerDuty / Phone call.
- **Trigger**: Primary does not acknowledge within threshold or requests assistance.

### 3. Engineering Leadership (Level 3)
- **Method**: Direct call / Slack.
- **Contacts**: VP Engineering, CTO.
- **Trigger**: Major outage (> 30 mins), security breach, or significant business impact.

## Communication Channels
- **Urgent Alerts**: PagerDuty.
- **Incident Coordination**: Slack channel `#incident-war-room`.
- **Stakeholder Updates**: Slack channel `#ops-announcements`.

## Executive Escalation Criteria
- Potential loss of data.
- Financial impact > $5,000.
- Public-facing outage affecting > 10% of users.
- Compliance/Legal risk.

## Business Impact Assessment Guidelines
- **High**: Revenue-generating flow is broken.
- **Medium**: Internal tools or non-critical features are degraded.
- **Low**: Aesthetic issues or minor bugs with workarounds.
