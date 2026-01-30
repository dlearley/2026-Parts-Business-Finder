# Incident Communication Templates

## Overview

This document provides communication templates for various incident scenarios.

## Internal Communication

### Incident Opened

**Channel**: #incidents

```
🚨 INCIDENT OPENED - SEV[1/2/3]

What: [Brief description - 1 sentence]
Impact: [Who is affected and how]
When: Started at [TIME] UTC
Status: Investigating
Lead: @[engineer-name]
War Room: [link to call/channel if applicable]

Next update in [15/30] minutes.
```

### Status Update

**Channel**: #incidents

```
📋 INCIDENT UPDATE - [INCIDENT-ID]

Status: [Investigating/Identified/Mitigating/Resolved]
Duration: [X] minutes
Impact: [Any changes to impact]

Progress:
- [What we've tried/learned]
- [Current theory/action]

Next Steps:
- [What we're doing next]

Next update in [15/30] minutes.
```

### Incident Resolved

**Channel**: #incidents

```
✅ INCIDENT RESOLVED - [INCIDENT-ID]

Duration: [X] minutes
Impact: [Final impact summary]
Resolution: [What fixed it]
Root Cause: [If known, or "TBD - postmortem scheduled"]

Timeline:
- [TIME] Issue detected
- [TIME] Investigation started
- [TIME] Root cause identified
- [TIME] Mitigation applied
- [TIME] Resolved

Postmortem: Scheduled for [DATE/TIME]
```

## External Communication (Status Page)

### Investigating

```
Title: [Service] - Investigating Issues

We are currently investigating an issue affecting [service/feature].
Some users may experience [symptoms].
Our team is actively working to resolve this issue.

Posted: [TIME] UTC
```

### Identified

```
Title: [Service] - Issue Identified

We have identified the cause of [service] issues and are working on a fix.
[Brief, non-technical explanation of issue]
Users may continue to experience [symptoms] until resolved.

Estimated time to resolution: [X] minutes/hours

Posted: [TIME] UTC
```

### Monitoring

```
Title: [Service] - Fix Deployed, Monitoring

We have deployed a fix for the [service] issue.
We are monitoring to ensure the issue is fully resolved.
Most users should see improved performance.

Posted: [TIME] UTC
```

### Resolved

```
Title: [Service] - Issue Resolved

The issue affecting [service] has been resolved.
All systems are operating normally.
We apologize for any inconvenience this may have caused.

Duration: [X] minutes/hours
Affected: [Brief description]

Posted: [TIME] UTC
```

## Customer Email Templates

### Initial Notification (Major Incident)

```
Subject: Service Disruption Notification - [Date]

Dear [Customer Name],

We are writing to inform you that [Company] is currently experiencing 
a service disruption affecting [service/feature].

What happened:
At approximately [TIME] UTC on [DATE], we detected [brief description].

Current status:
Our engineering team is actively investigating and working to restore
full service as quickly as possible.

What you may experience:
- [Symptom 1]
- [Symptom 2]

What we're doing:
- [Action 1]
- [Action 2]

We will provide updates every [30/60] minutes until the issue is resolved.

For real-time status updates, please visit: [status page URL]

We apologize for any inconvenience this may cause.

Sincerely,
[Company] Operations Team
```

### Resolution Notification

```
Subject: Service Restored - [Date] Incident Resolution

Dear [Customer Name],

We are pleased to inform you that the service disruption reported earlier
today has been resolved.

Summary:
- Incident started: [TIME] UTC
- Incident resolved: [TIME] UTC
- Total duration: [X] hours/minutes
- Services affected: [List]

What happened:
[Brief, non-technical explanation of what caused the issue]

Resolution:
[Brief explanation of how it was fixed]

Preventive measures:
We are implementing the following measures to prevent similar issues:
- [Measure 1]
- [Measure 2]

We understand the impact this had on your operations and sincerely
apologize for any inconvenience caused.

If you have any questions or concerns, please contact our support team
at [support email] or [support phone].

Thank you for your patience and continued trust in [Company].

Sincerely,
[Company] Operations Team
```

### Data Breach Notification (if required)

**⚠️ Note: Always involve Legal before sending**

```
Subject: Important Security Notice - Action May Be Required

Dear [Customer Name],

We are writing to inform you of a security incident that may have
affected your personal information.

What happened:
On [DATE], we discovered [brief description of incident]. We immediately
began an investigation and took steps to secure our systems.

What information was involved:
Based on our investigation, the following types of information may
have been affected:
- [Type 1]
- [Type 2]

What we are doing:
- [Action 1]
- [Action 2]
- We have notified relevant authorities as required by law

What you can do:
- [Recommendation 1]
- [Recommendation 2]
- [Recommendation 3]

We take the security of your information very seriously and are
committed to protecting your data. We deeply regret that this
incident occurred.

If you have questions, please contact us at:
Email: [dedicated incident email]
Phone: [dedicated incident phone]
Hours: [availability]

Sincerely,
[Company] Security Team
```

## Stakeholder Communication

### Executive Update

```
To: Leadership Team
Subject: Incident Update - [Brief Description]

Executive Summary:
[2-3 sentence summary]

Impact:
- Users affected: [Number/Percentage]
- Revenue impact: [Estimate if applicable]
- Duration: [X] minutes/hours

Status:
- Current state: [Investigating/Mitigating/Resolved]
- ETA to resolution: [Estimate]

Actions:
- [What's being done]

Communication:
- [What's been communicated to customers]

Next update: [Time]
```

## Communication Timing

| Severity | Internal Update | External Update | Exec Update |
|----------|-----------------|-----------------|-------------|
| SEV1 | Every 15 min | Every 30 min | Every 30 min |
| SEV2 | Every 30 min | Every 60 min | Every 60 min |
| SEV3 | Every 60 min | As needed | End of day |

## Related Documents

- [Incident Response](incident-response.md)
- [On-Call Schedule](on-call-schedule.md)
