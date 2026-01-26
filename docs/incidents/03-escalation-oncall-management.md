# Escalation & On-Call Management

## Overview

This document outlines the on-call rotation schedules, escalation matrix, service owner responsibilities, executive escalation procedures, and communication chains for incident management at Parts Business Finder.

---

## On-Call Rotation Schedules

### Rotation Structure

#### Primary Rotation Teams

**1. Platform/DevOps Team**
- **Coverage:** Infrastructure, databases, caching, monitoring, CI/CD
- **Schedule:** 24/7 rotation, weekly primary/secondary
- **Team Size:** 6 engineers (primary + secondary + backup)
- **Handoff:** Monday 9:00 AM PST, weekly handoff meeting

**2. API/Backend Team**
- **Coverage:** API services, business logic, integrations, message queues
- **Schedule:** 24/7 rotation, weekly primary/secondary
- **Team Size:** 8 engineers (primary + secondary + backup)
- **Handoff:** Monday 9:00 AM PST, weekly handoff meeting

**3. Frontend Team**
- **Coverage:** Web application, mobile apps, CDN, asset delivery
- **Schedule:** Business hours coverage (6 AM - 6 PM PST), weekend on-call rotation
- **Team Size:** 6 engineers
- **Handoff:** Daily 9:00 AM PST for business hours, weekly for weekends

**4. Security Team**
- **Coverage:** Security incidents, vulnerabilities, access management
- **Schedule:** 24/7 rotation, shared with DevOps
- **Team Size:** 4 security engineers
- **Handoff:** Monday 9:00 AM PST, weekly handoff meeting

**5. Customer Support Team**
- **Coverage:** Customer-reported issues, customer data requests, billing issues
- **Schedule:** 24/7 coverage via support ticketing system
- **Team Size:** 8 support engineers + escalations to engineering
- **Handoff:** Daily 6 AM/6 PM PST shift handoff

#### Rotation Schedule Format

**Week Rotation Example (Platform Team):**

| Week | Primary | Secondary | Backup |
|------|---------|-----------|--------|
| Week 1 (Jan 1-7) | Alex G. | Brian K. | Carlos M. |
| Week 2 (Jan 8-14) | Brian K. | Carlos M. | Dana R. |
| Week 3 (Jan 15-21) | Carlos M. | Dana R. | Emily S. |
| Week 4 (Jan 22-28) | Dana R. | Emily S. | Frank L. |
| Week 5 (Jan 29-Feb 4) | Emily S. | Frank L. | Alex G. |

**Weekend Rotation (Frontend Team):**

| Weekend | On-Call Engineer | Backup |
|---------|-------------------|--------|
| Jan 6-7 | Sarah T. | Michael P. |
| Jan 13-14 | Michael P. | Jessica L. |
| Jan 20-21 | Jessica L. | Sarah T. |
| Jan 27-28 | Sarah T. | Michael P. |

### On-Call Responsibilities

#### Primary On-Call Engineer

**Responsibilities:**
- First responder for all incidents within scope
- Acknowledge alerts within SLA timeframes
- Investigate and mitigate incidents or escalate appropriately
- Document all actions in incident tracking system
- Communicate updates in war room channel
- Participate in handoff meetings
- Maintain on-call equipment (laptop, phone, VPN tokens)

**Expectations:**
- Must be reachable via phone and Slack 24/7
- Must have reliable internet access at all times
- Must not consume alcohol or be impaired while on-call
- Must have <5 minute response time to critical alerts
- Must complete all handoff documentation

#### Secondary On-Call Engineer

**Responsibilities:**
- Backup for primary engineer
- Assists primary during incidents
- Takes over if primary is unavailable or overwhelmed
- Reviews alerts that primary marks as non-critical
- Participates in post-incident reviews for incidents they handled

**Expectations:**
- Must be reachable via phone and Slack
- Should be able to take over within 15 minutes
- Participates in handoff meetings

#### Backup Engineer

**Responsibilities:**
- Third line of defense
- Available for major incidents (P0/P1)
- Supports both primary and secondary as needed
- Can be called upon for extended incidents

**Expectations:**
- Should be reachable within 30 minutes
- Participates in major incidents and reviews

### On-Call Handoff Process

#### Weekly Handoff Meeting (Every Monday 9:00 AM PST)

**Attendees:**
- Outgoing primary, secondary, backup
- Incoming primary, secondary, backup
- Team Lead
- Engineering Manager (optional for non-critical weeks)

**Agenda:**
1. **Review Previous Week:**
   - Incidents handled (count, severity, types)
   - Outstanding issues or concerns
   - Lessons learned or recommendations

2. **Current System State:**
   - Known issues or warnings
   - Upcoming deployments or maintenance
   - Recent changes that might affect on-call

3. **Calendar Review:**
   - PTO/Time off for the week
   - Any special events or releases
   - Coverage gaps that need addressing

4. **Equipment and Access:**
   - Confirm VPN tokens are working
   - Confirm PagerDuty access
   - Confirm access to all systems

5. **Questions and Answers**

**Handoff Checklist:**
- [ ] Incident tracking system access confirmed
- [ ] PagerDuty schedule verified
- [ ] Slack notifications configured
- [ ] VPN access tested
- [ ] Monitoring dashboards accessible
- [ ] Runbooks reviewed for relevant services
- [ ] Emergency contacts updated
- [ ] PTO schedule reviewed
- [ ] Outstanding tickets documented
- [ ] Handoff meeting completed

#### Daily Handoff (Business Hours Teams)

**Format:** Slack message in team channel

**Template:**
```
Daily Handover - [Date] - [Name]

Today's On-Call: [@primary]
Tomorrow's On-Call: [@tomorrow]

Outstanding Issues:
- [Description of any open issues]

Upcoming:
- [Any deployments, maintenance, or events]

Notes:
[Any other relevant information]
```

---

## Escalation Matrix

### Escalation Paths by Severity

#### P0 - Critical Incidents

**Timeline:**

| Time | Action | Who |
|------|--------|-----|
| T+0 | Alert triggers, page primary on-call | PagerDuty |
| T+5 min | If no acknowledgment, page secondary | PagerDuty |
| T+10 min | If no acknowledgment, page team lead | PagerDuty + Phone |
| T+15 min | Notify Engineering Lead & DevOps Lead | Slack + Phone |
| T+30 min | Notify VP Engineering & CTO | Phone + SMS |
| T+60 min | Executive team notification | Email + Phone |

**Escalation Contacts:**

| Role | Primary | Backup | Contact Method |
|------|---------|--------|----------------|
| Platform Lead | Robert B. | Jennifer M. | Slack, PagerDuty, Phone: +1-XXX-XXX-XXXX |
| API Team Lead | Michael T. | Sarah L. | Slack, PagerDuty, Phone: +1-XXX-XXX-XXXX |
| Engineering Lead | William H. | Lisa P. | Slack, Phone: +1-XXX-XXX-XXXX |
| DevOps Lead | David K. | Emily R. | Slack, Phone: +1-XXX-XXX-XXXX |
| VP Engineering | Alex G. | Rachel N. | Phone: +1-XXX-XXX-XXXX |
| CTO | Thomas W. | Nancy C. | Phone: +1-XXX-XXX-XXXX |

#### P1 - High Incidents

**Timeline:**

| Time | Action | Who |
|------|--------|-----|
| T+0 | Alert triggers, page primary on-call | PagerDuty |
| T+15 min | If no acknowledgment, page secondary | PagerDuty |
| T+30 min | Page team lead | PagerDuty + Slack |
| T+60 min | Notify Engineering Lead | Slack + Phone |
| T+120 min | Notify VP Engineering | Email |

#### P2 - Medium Incidents

**Timeline:**

| Time | Action | Who |
|------|--------|-----|
| T+0 | Alert triggers, notify team | Slack |
| T+30 min | @mention team lead in incident channel | Slack |
| T+60 min | Email team lead if no response | Email |
| T+120 min | Notify Engineering Lead | Slack |

#### P3 - Low Incidents

**Timeline:**

| Time | Action | Who |
|------|--------|-----|
| T+0 | Create ticket in backlog | Incident System |
| T+24 hours | @mention in daily standup | Slack |
| T+48 hours | Flag to team lead for prioritization | Slack |

### Escalation Decision Trees

```
P0 Incident Detected
       │
       ├─ Primary acknowledges within 5 min? ─YES─→ Continue resolution
       │   │
       │   └─ NO → Page secondary
       │           │
       │           ├─ Secondary acknowledges within 5 min? ─YES─→ Continue resolution
       │           │
       │           └─ NO → Page team lead
       │                   │
       │                   ├─ Lead acknowledges within 5 min? ─YES─→ Continue resolution
       │                   │
       │                   └─ NO → Page Engineering Lead + DevOps Lead
       │                           │
       │                           └─ Escalate to VP Engineering after 30 min if unresolved
       │
P1 Incident Detected
       │
       ├─ Primary acknowledges within 15 min? ─YES─→ Continue resolution
       │   │
       │   └─ NO → Page secondary
       │           │
       │           └─ Team lead after 30 min if no resolution
       │
P2 Incident Detected
       │
       ├─ Team responds within 30 min? ─YES─→ Continue resolution
       │   │
       │   └─ Escalate to team lead after 1 hour
       │
P3 Incident Detected
       │
       └─ Add to backlog, review in planning
```

---

## Service Owner Responsibilities

### Service Ownership Matrix

| Service | Primary Owner | Team | Secondary Owner | Escalation Path |
|---------|--------------|------|-----------------|-----------------|
| API Gateway | Robert B. | Platform | Jennifer M. | Platform Lead → Engineering Lead |
| Authentication Service | Michael T. | API | Sarah L. | API Lead → Engineering Lead |
| Customer API | Brian K. | API | Carlos M. | API Lead → Engineering Lead |
| Parts Catalog API | Dana R. | API | Emily S. | API Lead → Engineering Lead |
| Orders API | Frank L. | API | Alex G. | API Lead → Engineering Lead |
| Payment Integration | Jessica L. | API | Sarah T. | API Lead → Engineering Lead |
| CRM Integration | Michael P. | API | Jessica L. | API Lead → Engineering Lead |
| PostgreSQL Database | William H. | DevOps | Lisa P. | DevOps Lead → Engineering Lead |
| Redis Cache | David K. | DevOps | Emily R. | DevOps Lead → Engineering Lead |
| Elasticsearch | William H. | DevOps | Lisa P. | DevOps Lead → Engineering Lead |
| Message Queue (RabbitMQ) | Robert B. | Platform | Jennifer M. | Platform Lead → Engineering Lead |
| Web Frontend | Nancy C. | Frontend | Thomas W. | Frontend Lead → Engineering Lead |
| Mobile App (iOS) | Chris W. | Frontend | Amanda B. | Frontend Lead → Engineering Lead |
| Mobile App (Android) | Chris W. | Frontend | Amanda B. | Frontend Lead → Engineering Lead |
| CDN/Asset Delivery | William H. | DevOps | Lisa P. | DevOps Lead → Engineering Lead |
| Monitoring (Prometheus) | Robert B. | Platform | Jennifer M. | Platform Lead → Engineering Lead |
| Logging (ELK) | David K. | DevOps | Emily R. | DevOps Lead → Engineering Lead |
| CI/CD Pipeline | Robert B. | Platform | Jennifer M. | Platform Lead → Engineering Lead |
| Security | Kevin L. | Security | Michelle D. | Security Lead → CTO |

### Service Owner Responsibilities

#### Primary Responsibilities

**Incident Response:**
- First point of contact for service-specific incidents
- Participate in all incidents involving their service
- Provide technical guidance during incident resolution
- Make decisions regarding service-specific mitigations

**Service Health:**
- Monitor service health metrics daily
- Review service-specific alerts weekly
- Tune alert thresholds to prevent fatigue
- Ensure service meets SLA and SLO targets

**Maintenance and Updates:**
- Plan and execute service deployments
- Coordinate maintenance windows
- Perform regular health checks
- Update documentation as needed

**Capacity Planning:**
- Monitor resource utilization trends
- Request capacity changes before limits are reached
- Plan for growth and seasonal traffic patterns
- Optimize costs while maintaining performance

**Documentation:**
- Maintain service runbooks
- Update architecture documentation
- Document known issues and workarounds
- Keep contact information current

**Team Coordination:**
- Train backup owners
- Share knowledge with team
- Participate in code reviews for service changes
- Mentor junior team members

#### Secondary Owner Responsibilities

- Backup for primary owner during PTO or unavailability
- Step in during extended incidents
- Participate in service discussions
- Learn service internals thoroughly
- Provide coverage during on-call rotations

---

## Executive Escalation Procedures

### When to Escalate to Executives

**Immediate Executive Notification (P0):**
- Complete service outage affecting all customers
- Confirmed data breach or security incident with customer impact
- Any incident expected to last >2 hours
- Regulatory or compliance issue
- Press or media inquiries related to incident

**Same-Day Executive Notification (P1):**
- Major service degradation affecting >50% of customers
- Incident expected to last >4 hours
- Multiple P1 incidents within 24 hours
- High-value customer impact

**Weekly Executive Summary (P2+):**
- All incidents above P2 threshold
- Monthly incident trends and metrics
- Recurring issues requiring investment

### Executive Escalation Process

#### Step 1: Determine Need for Escalation

Use this checklist to decide:

```
□ Is this a P0 incident?
□ Will this affect all customers?
□ Is there confirmed data loss/exposure?
□ Is the regulatory/legal risk high?
□ Will this impact revenue significantly?
□ Is there press/media interest?
□ Will resolution take >2 hours for P0 or >4 hours for P1?
□ Have we had multiple similar incidents recently?
```

If any item is checked → Escalate to executives

#### Step 2: Prepare Executive Briefing

**Executive Briefing Template:**

```
INCIDENT BRIEFING - [INC-XXXXX]

Date/Time: [Timestamp]
Severity: [P0/P1]
Incident Commander: [@commander]

EXECUTIVE SUMMARY:
[2-3 sentence summary of the incident]

CURRENT STATUS:
[Investigating|Mitigating|Resolved]

IMPACT:
- Customers affected: [number or percentage]
- Revenue impact (if known): [$X/hour]
- Services affected: [list of services]
- Geographic impact: [regions]

TIMELINE:
- Started: [timestamp]
- First detected: [timestamp]
- Current duration: [X hours Y minutes]

WHAT WE'RE DOING:
[Brief description of actions being taken]

ESTIMATED RESOLUTION:
[Time or "Unknown at this time"]

STAKEHOLDER NOTIFICATIONS:
□ Customers - [Time sent or "Not yet"]
□ Support team - [Time notified]
□ Legal/Compliance - [Notified or N/A]
□ PR/Communications - [Notified or N/A]

WHAT WE NEED:
[Any specific help or resources needed from executives]

NEXT UPDATE:
[Time of next update]

Contact:
Incident Commander: [@commander] - [Phone]
Engineering Lead: [@lead] - [Phone]
```

#### Step 3: Execute Escalation

**Contact Hierarchy:**

1. **VP Engineering** - Primary executive contact
   - Phone: +1-XXX-XXX-XXXX
   - Slack: @vp-engineering
   - Email: vp-engineering@partsfinder.com

2. **CTO** - If VP Engineering unavailable or if CTO-specific issue
   - Phone: +1-XXX-XXX-XXXX
   - Slack: @cto
   - Email: cto@partsfinder.com

3. **CEO** - Only for confirmed data breaches, major financial impact, or press inquiries
   - Phone: +1-XXX-XXX-XXXX
   - Slack: @ceo
   - Email: ceo@partsfinder.com

**Escalation Script:**

```
"Hello [Name], this is [Your Name] calling with a P0/P1 incident briefing.

[Briefly describe incident]

Current impact is [X customers/regions affected].

We are currently [investigating/mitigating] and estimate resolution by [time or unknown].

I'm sending you a detailed briefing to [email/Slack].

Do you have any questions or immediate guidance?"
```

#### Step 4: Ongoing Communication

**Update Frequency:**
- P0: Every 15-30 minutes during active incident
- P1: Every 30-60 minutes during active incident
- Post-resolution: Final summary within 1 hour

**Communication Channels:**
- Primary: Slack DM for updates
- Secondary: Email for detailed summaries
- Tertiary: Phone for critical decisions

#### Step 5: Post-Incident Executive Briefing

**Within 24 hours of resolution:**

**Executive Debrief Template:**

```
POST-INCIDENT EXECUTIVE BRIEFING - [INC-XXXXX]

Incident: [Title]
Date: [Date]
Duration: [X hours]
Severity: [P0/P1]

IMPACT SUMMARY:
- Customers affected: [number]
- Revenue impact: [$X]
- SLA breaches: [Yes/No - details]

ROOT CAUSE:
[High-level description, non-technical]

WHAT HAPPENED:
[Timeline of major events]

WHAT WE DID TO FIX IT:
[Description of fix]

WHAT WE'RE DOING TO PREVENT RECURRENCE:
- [Preventive measure 1]
- [Preventive measure 2]
- [Preventive measure 3]

ACTION ITEMS:
- [ ] [Action] - Owner - Due date
- [ ] [Action] - Owner - Due date

LESSONS LEARNED:
[Key takeaways]

EXECUTIVE QUESTIONS:
[Any questions or concerns raised by executives]

NEXT STEPS:
[RCA scheduled for: Date/Time]
[Action items tracked in: Jira/Linear ticket]

Sign-off:
Incident Commander: [Name]
Engineering Lead: [Name]
Date: [Date]
```

---

## Communication Chains

### Internal Communication Chains

#### P0 Incident Communication Flow

```
Alert Triggers
    ↓
PagerDuty pages Primary On-Call
    ↓
Primary acknowledges (5 min SLA)
    ↓
Create incident in tracking system
    ↓
Post to #incidents Slack channel
    ↓
Create war room: #incident-XXXXX
    ↓
Notify Engineering Team Leads (Slack @mention)
    ↓
Update status page (5 min SLA)
    ↓
Prepare customer communication (if needed)
    ↓
If not resolved in 15 min:
    → Page Secondary On-Call
    → Notify VP Engineering
    → Prepare executive briefing
    ↓
If not resolved in 30 min:
    → Notify CTO
    → Execute executive escalation
    ↓
Ongoing updates (every 15 min)
    ↓
Resolution → Notify all channels
    ↓
Schedule RCA meeting
```

#### P1 Incident Communication Flow

```
Alert Triggers
    ↓
PagerDuty pages Primary On-Call
    ↓
Primary acknowledges (15 min SLA)
    ↓
Create incident in tracking system
    ↓
Post to #incidents Slack channel
    ↓
Create war room: #incident-XXXXX
    ↓
Notify relevant Team Lead (Slack @mention)
    ↓
Update status page (15 min SLA)
    ↓
If not resolved in 30 min:
    → Page Secondary On-Call
    → Notify Engineering Lead
    ↓
Ongoing updates (every 30 min)
    ↓
Resolution → Notify all channels
    ↓
Schedule RCA meeting (if needed)
```

### External Communication Chains

#### Customer Communication Flow

```
Incident Detected
    ↓
Assess customer impact
    ↓
If P0 or P1:
    → Update status page (within 5-15 min)
    → Prepare customer notification template
    → Get approval for customer communication
    → Send customer communication (within 30 min)
    ↓
Ongoing status updates (every 15-30 min)
    ↓
Resolution notification
    ↓
Post-incident summary on status page (after RCA)
```

#### Communication Approval Matrix

| Communication Type | Approval Required | Who Approves |
|-------------------|-------------------|--------------|
| P0 status page update | No | Incident Commander |
| P0 customer email | Yes (within 30 min) | VP Engineering or CTO |
| P0 press statement | Yes | CEO + Legal |
| P1 status page update | No | Incident Commander |
| P1 customer email | Yes (for outages >30 min) | Engineering Lead |
| P2 status page update | No | Incident Commander |
| P2 customer email | Rarely | Engineering Lead |
| Social media response | Yes | PR/Communications + Legal |
| Regulatory notification | Yes | Legal + Compliance |

---

## On-Call Guidelines and Best Practices

### On-Call Equipment

**Required Equipment:**
- Laptop with admin access
- Reliable phone with data plan
- VPN tokens and access cards
- Reliable internet connection (backup connection recommended)
- Power bank for phone/laptop

**Recommended:**
- Second phone/device as backup
- Mobile hotspot for backup internet
- Noise-canceling headphones

### On-Call Health and Wellbeing

**Guidelines:**
- Maximum of 1 week on primary on-call per month
- Minimum of 2 weeks off between primary on-call rotations
- No on-call during approved PTO
- Take breaks during extended incidents
- Get adequate rest when not actively responding

**Support:**
- Debrief after major incidents
- Access to mental health resources
- On-call compensation policy
- Ability to swap rotations with reason

### On-Call Performance Expectations

**Response Time SLAs:**
- P0 alerts: <5 minutes to acknowledge
- P1 alerts: <15 minutes to acknowledge
- P2 alerts: <60 minutes to acknowledge
- P3 alerts: <24 hours to acknowledge

**Quality Metrics:**
- 95%+ alert acknowledgment within SLA
- <5% false positive rate
- <10% escalation rate
- Positive feedback from team post-incident

### On-Call Training Requirements

**New Engineer Training (First 3 months):**
- Shadow on-call engineers (2 weeks)
- Complete on-call training modules
- Participate in incident simulations (monthly)
- Learn all runbooks for team services
- Complete infrastructure access certification

**Ongoing Training:**
- Monthly incident review meetings
- Quarterly runbook refresh sessions
- Bi-annual incident simulations
- Annual on-call certification renewal

---

## Related Documents

- [Incident Classification Framework](./01-incident-classification-framework.md)
- [Incident Response Procedures](./02-incident-response-procedures.md)
- [Communication Templates](./04-communication-templates.md)
- [Runbooks](../runbooks/)
- [Post-Incident Review Process](./05-post-incident-review-process.md)
