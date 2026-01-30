# On-Call Schedule and Procedures

## Overview

This document describes the on-call rotation, responsibilities, and handoff procedures for the Parts Business Finder platform operations team.

## On-Call Rotation

### Primary On-Call

- **Rotation Period**: Weekly (Monday 09:00 UTC to Monday 09:00 UTC)
- **Response Time**: 5 minutes for SEV1, 15 minutes for SEV2
- **Availability**: 24/7 during rotation

### Secondary On-Call (Backup)

- **Role**: Backup for primary, escalation point
- **Response Time**: 15 minutes for SEV1, 30 minutes for SEV2
- **Availability**: Reachable within escalation window

### Schedule Management

On-call schedule managed in PagerDuty:
- URL: https://pagerduty.com/parts-finder/schedules
- Overrides can be requested 48 hours in advance
- Swap requests require manager approval

## On-Call Responsibilities

### During Rotation

1. **Monitor** alerts and dashboards
2. **Respond** to pages within SLA
3. **Triage** and classify incidents
4. **Resolve** or escalate as needed
5. **Document** all incidents
6. **Handoff** to next on-call

### Response Expectations

| Severity | Acknowledge | Respond | Update Frequency |
|----------|-------------|---------|------------------|
| SEV1 | 5 min | Immediate | Every 15 min |
| SEV2 | 15 min | 30 min | Every 30 min |
| SEV3 | 1 hour | 4 hours | Daily |

### Not On-Call Responsibilities

- Keep PagerDuty profile updated
- Respond to escalations
- Support primary on-call when requested

## Handoff Procedure

### Outgoing On-Call (End of Rotation)

#### 1. Prepare Handoff Document

```markdown
## On-Call Handoff: [DATE]

### Active Incidents
- [INC-001]: Description, status, next steps

### Recent Incidents (Past 7 Days)
- [INC-002]: Resolved, brief summary

### Ongoing Issues
- [ISSUE-001]: Known flaky test, monitoring

### Recent Changes
- [DATE]: Deployed v1.2.3 - new search feature
- [DATE]: Database migration - added index

### Scheduled Maintenance
- [DATE]: Certificate renewal
- [DATE]: Infrastructure upgrade

### Warnings/Alerts to Watch
- Alert X has been noisy, may need tuning
- System Y is running hot, may need scaling

### Notes
- Any other relevant information
```

#### 2. Schedule Handoff Meeting

- Duration: 15-30 minutes
- Attendees: Outgoing + Incoming on-call
- Time: Monday 09:00 UTC

#### 3. Handoff Meeting Agenda

1. Review active incidents (5 min)
2. Review recent incidents (5 min)
3. Discuss ongoing issues (5 min)
4. Review scheduled maintenance (5 min)
5. Q&A (5-10 min)

### Incoming On-Call (Start of Rotation)

#### 1. Before Handoff

- [ ] PagerDuty app installed and notifications enabled
- [ ] VPN access verified
- [ ] SSH keys / kubectl access verified
- [ ] Runbook access verified
- [ ] Phone charged

#### 2. During Handoff

- [ ] Review handoff document
- [ ] Ask questions about any unclear items
- [ ] Verify access to all systems
- [ ] Confirm emergency contacts

#### 3. After Handoff

- [ ] Acknowledge PagerDuty rotation
- [ ] Check monitoring dashboards
- [ ] Review any active alerts
- [ ] Send confirmation to team

## Escalation Procedures

### Escalation Triggers

**Escalate to Secondary On-Call**:
- Unable to resolve within 30 minutes (SEV1)
- Need additional expertise
- Multiple simultaneous incidents

**Escalate to Engineering Manager**:
- SEV1 not resolved within 1 hour
- Customer-facing issue lasting > 30 minutes
- Data loss or security incident

**Escalate to VP Engineering**:
- SEV1 not resolved within 2 hours
- Major customer impact
- PR or legal implications

### Escalation Commands

```bash
# Escalate via PagerDuty
/pd escalate secondary

# Direct page
/pd page @engineer-name "SEV1: Brief description"

# Slack escalation
/slack-notify #incidents "@oncall-secondary SEV1 escalation: [description]"
```

## Tools and Access

### Required Access

| System | Access Level | How to Get |
|--------|--------------|------------|
| PagerDuty | Responder | IT ticket |
| AWS Console | ReadOnly + specific actions | IT ticket |
| Kubernetes | cluster-admin | IT ticket |
| Grafana | Editor | IT ticket |
| Slack | #incidents, #alerts-* | Auto-added |

### Essential Bookmarks

- [Grafana Dashboard](https://grafana.parts-finder.internal)
- [PagerDuty](https://pagerduty.com/parts-finder)
- [AWS Console](https://console.aws.amazon.com)
- [Runbooks](https://github.com/parts-finder/runbooks)
- [Status Page Admin](https://status.parts-finder.com/admin)

### Mobile Setup

1. Install PagerDuty app
2. Enable push notifications
3. Configure escalation preferences
4. Test with mock alert monthly

## Compensation and Coverage

### On-Call Compensation

- On-call stipend: [Per company policy]
- Incident response: [Per company policy]
- Weekend/holiday: [Per company policy]

### Coverage Requests

**Swap Rotation**:
1. Find coverage from team
2. Submit override in PagerDuty
3. Notify manager

**Emergency Coverage**:
1. Contact manager
2. Manager arranges coverage
3. PagerDuty updated

**Vacation/Leave**:
- Request minimum 2 weeks advance
- Ensure coverage arranged before approval
- Update PagerDuty schedule

## Training Requirements

### New On-Call Engineers

Before joining rotation:
- [ ] Complete incident response training
- [ ] Shadow 2 on-call rotations
- [ ] Successfully resolve simulated incident
- [ ] Review all runbooks
- [ ] Pass access verification

### Ongoing Training

- Monthly: DR drill participation
- Quarterly: Runbook review
- Annually: Incident response refresher

## Metrics and Review

### On-Call Metrics

| Metric | Target |
|--------|--------|
| Acknowledge time (SEV1) | < 5 min |
| MTTR | < 30 min |
| Escalation rate | < 20% |
| Alert accuracy | > 95% |
| Handoff documentation | 100% |

### Weekly Review

- Review all incidents from past week
- Identify patterns or repeat issues
- Update runbooks as needed
- Adjust alert thresholds if needed

### Monthly Review

- Review on-call metrics
- Identify burnout risks
- Adjust rotation if needed
- Update training materials

## Emergency Contacts

| Role | Primary Contact | Backup Contact |
|------|-----------------|----------------|
| On-Call Primary | PagerDuty | [Phone] |
| On-Call Secondary | PagerDuty | [Phone] |
| Engineering Manager | [Name] | [Phone] |
| VP Engineering | [Name] | [Phone] |
| AWS Support | [Case system] | [Phone] |
| Security Team | [Name] | [Phone] |

## Related Documents

- [Incident Response](incident-response.md)
- [Escalation Procedures](incident-response.md#escalation)
- [Runbook Index](README.md)
