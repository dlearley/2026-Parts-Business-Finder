# Incident Response Runbook

## Overview

This runbook describes the incident response process for the Parts Business Finder platform, from detection to resolution and post-incident review.

## Severity Classification

| Severity | Description | Response Time | Examples |
|----------|-------------|---------------|----------|
| **SEV1** | Complete outage, data loss, security breach | Immediate | Site down, database corruption, data breach |
| **SEV2** | Major feature degraded, significant user impact | 15 minutes | Search unavailable, checkout broken, high error rate |
| **SEV3** | Minor feature affected, limited user impact | 1 hour | Slow performance, minor UI issues |

## Response Process

### Phase 1: Detection & Triage (0-5 minutes)

#### 1.1 Acknowledge Alert

```bash
# Acknowledge in PagerDuty within 5 minutes
# Or via Slack: /pd ack
```

#### 1.2 Initial Assessment

```bash
# Check system status
./scripts/deployment/status.sh production

# Check error rate
curl -s https://prometheus.parts-finder.internal/api/v1/query?query=error_rate

# Check recent deployments
kubectl rollout history deployment/parts-api -n production
```

**Quick Assessment Questions**:
- What services are affected?
- What is the user impact?
- When did it start?
- Any recent changes (deployments, configs)?

#### 1.3 Classify Severity

| Check | SEV1 | SEV2 | SEV3 |
|-------|------|------|------|
| Complete outage? | ✓ | | |
| Data loss/corruption? | ✓ | | |
| Security breach? | ✓ | | |
| Major feature down? | | ✓ | |
| > 10% users affected? | | ✓ | |
| Minor feature affected? | | | ✓ |
| < 1% users affected? | | | ✓ |

### Phase 2: Communicate & Mobilize (5-10 minutes)

#### 2.1 Open Incident Channel

```bash
/slack-create-channel incidents-YYYYMMDD-brief-description
```

#### 2.2 Post Initial Update

**Template**:
```
🚨 INCIDENT OPENED - [SEV1/SEV2/SEV3]

What: [Brief description of the issue]
Impact: [User impact - what's broken, who's affected]
When: Started at [TIME UTC]
Status: Investigating
Lead: @your-name

Next update in 15 minutes.
```

#### 2.3 Escalate if Needed

**SEV1 Escalation**:
```bash
# Page additional responders
/pd escalate engineering-manager
/pd escalate vp-engineering

# Notify stakeholders
/slack-notify #leadership "SEV1 incident in progress - see #incidents-YYYYMMDD"
```

#### 2.4 Assign Roles

| Role | Responsibility |
|------|----------------|
| **Incident Commander** | Coordinates response, makes decisions |
| **Technical Lead** | Investigates root cause, implements fix |
| **Communications** | Updates stakeholders, status page |
| **Scribe** | Documents timeline and actions |

### Phase 3: Investigate & Diagnose (10-30 minutes)

#### 3.1 Gather Data

```bash
# Check application logs
kubectl logs -l app=parts-api -n production --since=30m | grep -i error

# Check recent changes
git log --oneline --since="2 hours ago"

# Check infrastructure
kubectl get events -n production --sort-by='.lastTimestamp'

# Check database
./scripts/database/health-check.sh production
```

#### 3.2 Form Hypothesis

Document hypotheses in incident channel:
```
📋 Investigation Update

Hypotheses:
1. [Hypothesis 1] - Investigating...
2. [Hypothesis 2] - Ruled out because...
3. [Hypothesis 3] - Testing...

Evidence:
- [Observation 1]
- [Observation 2]
```

#### 3.3 Check Common Causes

- [ ] Recent deployment?
- [ ] Configuration change?
- [ ] Infrastructure issue (AWS status)?
- [ ] Database issue (connections, replication)?
- [ ] External dependency down?
- [ ] Traffic spike?
- [ ] Security attack?

### Phase 4: Mitigate & Resolve (30-60 minutes)

#### 4.1 Implement Mitigation

**Option: Rollback Deployment**
```bash
./scripts/deployment/rollback.sh production
```

**Option: Scale Up Resources**
```bash
kubectl scale deployment parts-api -n production --replicas=10
```

**Option: Enable Circuit Breaker**
```bash
kubectl set env deployment/parts-api -n production CIRCUIT_BREAKER_ENABLED=true
```

**Option: Block Bad Traffic**
```bash
./scripts/security/block-ip.sh <ip-address>
```

#### 4.2 Monitor Recovery

```bash
# Watch error rate
watch -n 5 'curl -s https://prometheus.../api/v1/query?query=error_rate'

# Watch service health
watch -n 5 'kubectl get pods -n production -l app=parts-api'
```

#### 4.3 Confirm Resolution

**Verification Checklist**:
- [ ] Error rate returned to baseline
- [ ] Latency returned to baseline
- [ ] All services healthy
- [ ] User-facing functionality restored
- [ ] No new errors in logs

### Phase 5: Communicate Resolution

#### 5.1 Update Incident Channel

**Template**:
```
✅ INCIDENT RESOLVED

Issue: [What happened]
Impact: [Duration, affected users]
Resolution: [What fixed it]
Root Cause: [If known, or "TBD - postmortem scheduled"]

Timeline:
- [TIME] Issue detected
- [TIME] Investigation started
- [TIME] Root cause identified
- [TIME] Mitigation applied
- [TIME] Resolved

Next Steps: Postmortem scheduled for [DATE]
```

#### 5.2 Update Status Page (if applicable)

```bash
# Update external status page
./scripts/status-page/update.sh resolved "The issue has been resolved. All systems operational."
```

#### 5.3 Notify Stakeholders

```bash
/slack-notify #leadership "Incident resolved - see #incidents-YYYYMMDD for details"
```

### Phase 6: Post-Incident Review

#### 6.1 Schedule Postmortem

Within 48 hours of incident resolution:
- Schedule 1-hour meeting
- Invite all responders
- Prepare timeline and data

#### 6.2 Write Postmortem Document

**Template**:
```markdown
# Postmortem: [Incident Title]

## Summary
[1-2 sentence summary]

## Impact
- Duration: X hours Y minutes
- Users affected: N
- Revenue impact: $X (if applicable)

## Timeline
| Time (UTC) | Event |
|------------|-------|
| HH:MM | [Event] |

## Root Cause
[Detailed explanation]

## Contributing Factors
1. [Factor 1]
2. [Factor 2]

## What Went Well
1. [Positive 1]
2. [Positive 2]

## What Could Be Improved
1. [Improvement 1]
2. [Improvement 2]

## Action Items
| Action | Owner | Due Date |
|--------|-------|----------|
| [Action 1] | @name | YYYY-MM-DD |

## Lessons Learned
[Key takeaways]
```

#### 6.3 Conduct Blameless Review

- Focus on systems and processes, not individuals
- Identify what made the incident possible
- Generate actionable improvements
- Share learnings broadly

## Communication Templates

### Status Page - Investigating
```
We are currently investigating an issue affecting [service]. 
Some users may experience [symptoms]. 
We will provide an update within 30 minutes.
```

### Status Page - Identified
```
We have identified the issue affecting [service] and are implementing a fix.
[Brief description of issue].
We expect resolution within [timeframe].
```

### Status Page - Resolved
```
The issue affecting [service] has been resolved.
[Brief description of fix].
We apologize for any inconvenience.
```

### Customer Email Template
```
Subject: Service Disruption Resolved - [Date]

Dear Customer,

On [date], our [service] experienced an outage lasting approximately [duration].
During this time, you may have experienced [symptoms].

Our team identified the root cause as [brief explanation] and implemented
a fix at [time]. All systems are now operating normally.

We take service reliability seriously and are implementing measures to
prevent similar issues in the future.

We apologize for any inconvenience this may have caused.

Sincerely,
The Parts Finder Team
```

## Quick Reference

### Essential Commands

```bash
# Check system health
./scripts/deployment/status.sh production

# Rollback deployment
./scripts/deployment/rollback.sh production

# Scale up
kubectl scale deployment parts-api -n production --replicas=10

# Check logs
kubectl logs -l app=parts-api -n production --tail=100

# Check events
kubectl get events -n production --sort-by='.lastTimestamp'
```

### Key URLs

| Resource | URL |
|----------|-----|
| Grafana | https://grafana.parts-finder.internal |
| PagerDuty | https://pagerduty.com/parts-finder |
| Status Page | https://status.parts-finder.com |
| AWS Status | https://status.aws.amazon.com |

### Escalation Contacts

| Role | Contact Method |
|------|----------------|
| On-Call Primary | PagerDuty |
| On-Call Secondary | PagerDuty |
| Engineering Manager | Slack @eng-manager |
| VP Engineering | Slack @vp-eng |

## Related Runbooks

- [Rollback Procedures](rollback.md)
- [Database Recovery](database-recovery.md)
- [Security Incident](security-incident.md)
- [Region Failover](region-failover.md)
