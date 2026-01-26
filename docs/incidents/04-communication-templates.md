# Communication Templates

## Overview

This document provides standardized communication templates for incident management, including internal notifications (Slack, email), customer communications (email, status page, in-app), stakeholder updates (management, board), and post-incident summaries.

---

## Internal Incident Notifications

### Slack Templates

#### Initial Incident Alert (P0/P1)

```
🚨 INCIDENT ALERT - P{{SEVERITY}} - {{INCIDENT_ID}}

{{INCIDENT_TITLE}}

📍 **Affected Systems:** {{AFFECTED_SYSTEMS}}
👥 **Impact:** {{IMPACT_DESCRIPTION}}
⏰ **Started:** {{START_TIME}}

**Incident Commander:** @{{COMMANDER}}
**War Room:** #{{INCIDENT_CHANNEL}}

🔗 **Status Page:** {{STATUS_PAGE_URL}}
🔗 **Incident Tracker:** {{INCIDENT_TRACKER_URL}}

@{{TEAM_SLUG}} @{{TEAM_LEADS_SLUG}}

---
Severity: P{{SEVERITY}}
Next Update: {{NEXT_UPDATE_TIME}}
```

**Example:**
```
🚨 INCIDENT ALERT - P0 - INC-2024-0145

API Gateway Returning 5xx Errors - All Customers Affected

📍 **Affected Systems:** API Gateway, Application Servers, Database
👥 **Impact:** All customers experiencing service unavailability
⏰ **Started:** 2024-01-15 14:32:00 UTC

**Incident Commander:** @john.developer
**War Room:** #incident-2024-0145

🔗 **Status Page:** https://status.partsfinder.com/incidents/2024-0145
🔗 **Incident Tracker:** https://incidents.partsfinder.com/INC-2024-0145

@platform-team @engineering-leads

---
Severity: P0
Next Update: 2024-01-15 14:47:00 UTC
```

#### Initial Incident Alert (P2/P3)

```
⚠️ INCIDENT ALERT - P{{SEVERITY}} - {{INCIDENT_ID}}

{{INCIDENT_TITLE}}

📍 **Affected Systems:** {{AFFECTED_SYSTEMS}}
👥 **Impact:** {{IMPACT_DESCRIPTION}}
⏰ **Started:** {{START_TIME}}

**Assigned To:** @{{ASSIGNEE}}

🔗 **Incident Tracker:** {{INCIDENT_TRACKER_URL}}

@{{TEAM_SLUG}}

---
Severity: P{{SEVERITY}}
```

#### Incident Status Update

```
📊 INCIDENT UPDATE - {{INCIDENT_ID}}

**Status:** {{STATUS}} [Investigating|Mitigating|Resolved]
**Time:** {{UPDATE_TIME}}

**Update:**
{{UPDATE_TEXT}}

**Current Impact:**
{{CURRENT_IMPACT}}

**ETA:** {{ESTIMATED_RESOLUTION_TIME}}

**Next Update:** {{NEXT_UPDATE_TIME}}
```

**Example:**
```
📊 INCIDENT UPDATE - INC-2024-0145

**Status:** Mitigating
**Time:** 2024-01-15 14:52:00 UTC

**Update:**
We've identified the issue as a database connection pool exhaustion. We're currently scaling up the database cluster and restarting application servers to restore connectivity. Initial testing shows improvement.

**Current Impact:**
- ~60% of customers still experiencing issues
- API partially operational

**ETA:** 45 minutes

**Next Update:** 2024-01-15 15:07:00 UTC
```

#### Incident Resolved Notification

```
✅ INCIDENT RESOLVED - {{INCIDENT_ID}}

**Title:** {{INCIDENT_TITLE}}
**Duration:** {{DURATION}}
**Resolved At:** {{RESOLUTION_TIME}}

**Resolution Summary:**
{{RESOLUTION_SUMMARY}}

**Follow-up Actions:**
- RCA scheduled for {{RCA_DATE}} at {{RCA_TIME}}
- Action items will be tracked in {{TRACKING_SYSTEM}}
- Updated runbook: {{RUNBOOK_URL}}

**Thanks to everyone who helped:**
{{TEAM_MEMBERS}}

---
War room archived: #{{INCIDENT_CHANNEL}}
Status page: {{STATUS_PAGE_URL}}
```

**Example:**
```
✅ INCIDENT RESOLVED - INC-2024-0145

**Title:** API Gateway Returning 5xx Errors - All Customers Affected
**Duration:** 1 hour 23 minutes
**Resolved At:** 2024-01-15 15:55:00 UTC

**Resolution Summary:**
Database connection pool exhaustion caused by a recent deployment. We rolled back the deployment, increased connection pool limits, and implemented additional monitoring. All systems are now operational.

**Follow-up Actions:**
- RCA scheduled for 2024-01-16 at 10:00 AM PST
- Action items tracked in Jira (PROJECT-4567)
- Updated runbook: https://docs.partsfinder.com/runbooks/database-connection-pool

**Thanks to everyone who helped:**
@john.developer @jane.smith @mike.johnson @sarah.williams @robert.brown

---
War room archived: #incident-2024-0145
Status page: https://status.partsfinder.com/incidents/2024-0145
```

#### Executive Briefing (Slack)

```
🔴 EXECUTIVE BRIEFING - P{{SEVERITY}} - {{INCIDENT_ID}}

**Incident:** {{INCIDENT_TITLE}}
**Commander:** @{{COMMANDER}}
**Time:** {{CURRENT_TIME}}

**Executive Summary:**
{{EXECUTIVE_SUMMARY}}

**Current Status:** {{STATUS}}
**Impact:** {{IMPACT_SUMMARY}}
**Duration:** {{DURATION}}

**What We're Doing:**
{{ACTIONS_BEING_TAKEN}}

**Estimated Resolution:** {{ETA}}

**Revenue Impact:** ${{REVENUE_IMPACT}}/hour (estimated)
**Customers Affected:** {{CUSTOMER_COUNT}}

**Stakeholder Notifications:**
- [ ] Customers - {{STATUS}}
- [ ] Support Team - {{STATUS}}
- [ ] Legal/Compliance - {{STATUS}}

**What We Need:**
{{ANY_NEEDS_FROM_EXECUTIVES}}

**Next Update:** {{NEXT_UPDATE_TIME}}

Contact:
@{{COMMANDER}} - {{PHONE_NUMBER}}
```

---

### Email Templates

#### Initial Alert Email (to Engineering Leadership)

**Subject:** {{URGENCY}} P{{SEVERITY}} Incident - {{INCIDENT_TITLE}} - {{INCIDENT_ID}}

```
INCIDENT ALERT - {{INCIDENT_ID}}

Severity: P{{SEVERITY}} ({{SEVERITY_LABEL}})
Title: {{INCIDENT_TITLE}}
Started: {{START_TIME}}
Duration: {{DURATION}}

INCIDENT DETAILS
===============
Commander: {{COMMANDER_NAME}}
War Room: {{INCIDENT_CHANNEL}}
Status Page: {{STATUS_PAGE_URL}}

AFFECTED SYSTEMS
===============
{{AFFECTED_SYSTEMS_LIST}}

IMPACT ASSESSMENT
=================
- Customers Affected: {{CUSTOMER_COUNT}}
- Revenue Impact: ${{REVENUE_IMPACT}}/hour
- Geographic Impact: {{REGIONS}}
- Services Down: {{DOWN_SERVICES}}

CURRENT STATUS
=============
{{CURRENT_STATUS_TEXT}}

WHAT WE'RE DOING
===============
{{ACTIONS_TEXT}}

ESTIMATED RESOLUTION
===================
{{ETA_TEXT}}

NEXT UPDATE
==========
{{NEXT_UPDATE_TIME}}

---
Incident Tracking System
https://incidents.partsfinder.com/{{INCIDENT_ID}}
```

#### Customer Impact Email (Draft - For Approval)

**Subject:** {{URGENCY}} {{INCIDENT_TYPE}} - Parts Business Finder Service Update

```
Dear Customer,

We are currently experiencing a {{INCIDENT_TYPE}} affecting {{AFFECTED_FEATURES}}.

INCIDENT DETAILS
===============
When did it start: {{START_TIME}}
What's affected: {{AFFECTED_SERVICES}}

WHAT'S HAPPENING
===============
{{WHAT_IS_HAPPENING_NON_TECHNICAL}}

WHAT WE'RE DOING
===============
Our engineering team is actively working to {{FIX_DESCRIPTION}}.

HOW THIS AFFECTS YOU
==================
{{CUSTOMER_IMPACT_TEXT}}

WHAT YOU CAN DO
==============
{{CUSTOMER_ACTION_ITEMS}}

We apologize for any inconvenience this may cause and will provide updates as they become available.

CHECK STATUS UPDATES
===================
For the latest information, please visit our status page:
{{STATUS_PAGE_URL}}

If you have any questions or need assistance, please contact our support team:
- Email: support@partsfinder.com
- Phone: {{SUPPORT_PHONE}}

Thank you for your patience and understanding.

Sincerely,
The Parts Business Finder Team
```

**Example:**
```
Subject: URGENT - Service Outage - Parts Business Finder Service Update

Dear Customer,

We are currently experiencing a service outage affecting search functionality and parts catalog access.

INCIDENT DETAILS
===============
When did it start: January 15, 2024 at 2:32 PM UTC
What's affected: Search, Parts Catalog, Order Placement

WHAT'S HAPPENING
===============
Our systems are experiencing technical difficulties that are preventing some users from accessing our search functionality and parts catalog. This may also affect the ability to place orders.

WHAT WE'RE DOING
===============
Our engineering team is actively working to identify and resolve the issue. We have identified the root cause and are implementing a fix.

HOW THIS AFFECTS YOU
==================
You may experience:
- Unable to search for parts
- Slow loading times for parts catalog
- Difficulty placing orders
- Intermittent errors when accessing the application

WHAT YOU CAN DO
==============
- Please wait a few minutes and try again
- If you have an urgent order, please contact our sales team directly at sales@partsfinder.com
- Check our status page for the latest updates

We apologize for any inconvenience this may cause and will provide updates as they become available.

CHECK STATUS UPDATES
===================
For the latest information, please visit our status page:
https://status.partsfinder.com/incidents/2024-0145

If you have any questions or need assistance, please contact our support team:
- Email: support@partsfinder.com
- Phone: 1-800-555-1234

Thank you for your patience and understanding.

Sincerely,
The Parts Business Finder Team
```

#### Resolution Email (to Customers)

**Subject:** Service Restored - {{INCIDENT_TITLE}}

```
Dear Customer,

We're pleased to inform you that the {{INCIDENT_TYPE}} has been resolved and all services are now operational.

INCIDENT SUMMARY
===============
Incident: {{INCIDENT_TITLE}}
Occurred: {{START_TIME}}
Resolved: {{RESOLUTION_TIME}}
Duration: {{DURATION}}

WHAT HAPPENED
=============
{{INCIDENT_SUMMARY_NON_TECHNICAL}}

WHAT WE DID TO FIX IT
====================
{{RESOLUTION_SUMMARY_NON_TECHNICAL}}

PREVENTING FUTURE ISSUES
========================
We are taking the following steps to prevent this from happening again:
{{PREVENTIVE_MEASURES}}

QUESTIONS OR CONCERNS
====================
If you experienced any issues as a result of this incident or have questions, please don't hesitate to contact our support team:
- Email: support@partsfinder.com
- Phone: {{SUPPORT_PHONE}}

We sincerely apologize for any disruption this may have caused to your business and appreciate your patience and understanding.

Thank you for being a valued customer of Parts Business Finder.

Sincerely,
The Parts Business Finder Team
```

---

## Customer Communications

### Status Page Templates

#### Initial Incident Post

```
{{INCIDENT_TITLE}}

We are currently experiencing issues with {{AFFECTED_SYSTEMS}}.

**Started:** {{START_TIME}} UTC
**Status:** {{STATUS}}

---

Latest Update: {{UPDATE_TIME}} UTC

We have detected an issue affecting {{AFFECTED_SERVICES}}. Our team is currently investigating and working to restore service as soon as possible.

Affected Components:
- {{COMPONENT_1}} - {{STATUS}}
- {{COMPONENT_2}} - {{STATUS}}

Next Update: {{NEXT_UPDATE_TIME}} UTC
```

#### Status Update Post

```
Update for {{INCIDENT_TITLE}}

**Status:** {{STATUS}}

---

Latest Update: {{UPDATE_TIME}} UTC

{{UPDATE_TEXT}}

**Impact:** {{CURRENT_IMPACT}}

**Estimated Resolution:** {{ETA}}

Next Update: {{NEXT_UPDATE_TIME}} UTC
```

#### Resolved Post

```
{{INCIDENT_TITLE}} - RESOLVED

**Resolved:** {{RESOLUTION_TIME}} UTC
**Duration:** {{DURATION}}

---

**Issue Summary:**
{{ISSUE_SUMMARY}}

**Resolution:**
{{RESOLUTION_SUMMARY}}

We apologize for any inconvenience this may have caused. A full incident report will be posted shortly with more details about what happened and what we're doing to prevent it from happening again.

Historical incidents can be viewed on our [Incident History page]({{INCIDENT_HISTORY_URL}}).
```

### In-App Notification Templates

#### Banner Notification

```
🔴 {{INCIDENT_TYPE}}

We're currently experiencing issues with {{AFFECTED_FEATURES}}. Our team is working to fix this. Learn more at {{STATUS_PAGE_URL}}.

[Dismiss] [View Status]
```

#### Modal Notification (for Critical Incidents)

```
⚠️ Service Alert

We're sorry, but we're currently experiencing a {{INCIDENT_TYPE}} that is affecting {{AFFECTED_FEATURES}}.

What you might experience:
{{USER_IMPACT_BULLETS}}

What we're doing:
{{ACTIONS_BEING_TAKEN}}

For the latest updates, please visit our status page.

[Check Status Page] [Close]
```

---

## Stakeholder Updates

### Management Update Template

**Subject:** Management Briefing - Incident {{INCIDENT_ID}} - {{SEVERITY}} Severity

```
MANAGEMENT BRIEFING
==================

Incident: {{INCIDENT_TITLE}}
ID: {{INCIDENT_ID}}
Severity: P{{SEVERITY}}
Date: {{INCIDENT_DATE}}

EXECUTIVE SUMMARY
================
{{EXECUTIVE_SUMMARY_2_3_SENTENCES}}

IMPACT METRICS
==============
- Duration: {{DURATION}}
- Customers Affected: {{CUSTOMER_COUNT}} ({{PERCENTAGE}}%)
- Revenue Impact: ${{REVENUE_IMPACT}} (estimated)
- SLA Breaches: {{SLA_BREACH_COUNT}} (if any)

TIMELINE
========
{{TIMELINE_SUMMARY}}

ROOT CAUSE
==========
{{ROOT_CAUSE_HIGH_LEVEL}}

RESOLUTION
=========
{{RESOLUTION_SUMMARY}}

PREVENTION ACTIONS
=================
{{PREVENTIVE_MEASURES_BULLETED}}

CUSTOMER COMMUNICATION
=====================
- Status Page Updated: Yes/No - {{TIMESTAMP}}
- Customer Email Sent: Yes/No - {{TIMESTAMP}}
- Press Inquiries: Yes/No

LESSONS LEARNED
==============
{{KEY_LESSONS}}

NEXT STEPS
==========
- RCA Meeting: {{RCA_DATE_TIME}}
- Action Items: {{ACTION_ITEM_COUNT}}
- Tracking: {{TRACKING_URL}}

Prepared by: {{COMMANDER_NAME}}
Approved by: {{APPROVER_NAME}}
Date: {{REPORT_DATE}}
```

### Board Update Template

**Subject:** Board Briefing - Significant Incident - {{INCIDENT_ID}}

```
BOARD BRIEFING
==============

Incident Summary: {{INCIDENT_TITLE}}
Incident ID: {{INCIDENT_ID}}
Date: {{INCIDENT_DATE}}
Severity: P{{SEVERITY}}

HIGH-LEVEL OVERVIEW
==================
{{HIGH_LEVEL_OVERVIEW_3_SENTENCES}}

BUSINESS IMPACT
===============
- Revenue Impact: ${{REVENUE_IMPACT}} ({{PERCENTAGE}} of MRR)
- Customer Impact: {{CUSTOMER_COUNT}} affected
- Market Impact: {{MARKET_IMPACT}}
- Brand Impact: {{BRAND_IMPACT}}

OPERATIONAL IMPACT
==================
- Systems Affected: {{SYSTEMS_LIST}}
- Duration: {{DURATION}}
- SLA Breaches: {{SLA_BREACH_DETAILS}}

CUSTOMER IMPACT
===============
- Enterprise Customers Affected: {{COUNT}} ({{CUSTOMER_NAMES}})
- Tier 1 Customers Affected: {{COUNT}} ({{CUSTOMER_NAMES}})
- Customer Complaints: {{COMPLAINT_COUNT}}
- Churn Risk: {{RISK_ASSESSMENT}}

ROOT CAUSE ANALYSIS
==================
{{ROOT_CAUSE_SUMMARY_NON_TECHNICAL}}

IMMEDIATE ACTIONS TAKEN
=======================
{{IMMEDIATE_ACTIONS_BULLETED}}

LONG-TERM ACTIONS
=================
{{LONG_TERM_ACTIONS_BULLETED}}

CUSTOMER COMMUNICATION
=====================
- Proactive Notifications: Yes/No
- Public Statement: Yes/No
- Media Coverage: Yes/No - {{MEDIA_DETAILS}}
- Customer Compensation: {{COMPENSATION_DETAILS}}

FINANCIAL IMPACT
===============
- Direct Cost: ${{DIRECT_COST}}
- Potential Revenue Loss: ${{REVENUE_LOSS}}
- Compensation Costs: ${{COMPENSATION_COST}}
- Total Estimated Impact: ${{TOTAL_COST}}

RISK ASSESSMENT
===============
- Recurrence Risk: {{RISK_LEVEL}}
- Regulatory Risk: {{RISK_LEVEL}}
- Legal Risk: {{RISK_LEVEL}}
- Reputational Risk: {{RISK_LEVEL}}

RECOMMENDATIONS
===============
{{BOARD_RECOMMENDATIONS}}

QUESTIONS FOR BOARD
==================
{{QUESTIONS}}

---
Prepared by: {{CTO_NAME}}
Date: {{REPORT_DATE}}
```

---

## Post-Incident Status Summaries

### Internal Post-Incident Summary

**Subject:** Post-Incident Summary - {{INCIDENT_ID}} - {{INCIDENT_TITLE}}

```
POST-INCIDENT SUMMARY
====================

Incident: {{INCIDENT_TITLE}}
ID: {{INCIDENT_ID}}
Severity: P{{SEVERITY}}
Date: {{INCIDENT_DATE}}

INCIDENT TIMELINE
=================
{{DETAILED_TIMELINE}}

ROOT CAUSE ANALYSIS
==================
{{ROOT_CAUSE_DETAILED}}

RESOLUTION
=========
{{RESOLUTION_DETAILED}}

METRICS
=======
- Time to Detect: {{TTD}}
- Time to Respond: {{TTR}}
- Time to Resolve: {{MTTR}}
- Total Duration: {{DURATION}}
- Customers Affected: {{CUSTOMER_COUNT}}
- Error Rate Peak: {{PEAK_ERROR_RATE}}

WHAT WENT WELL
==============
{{WHAT_WENT_WELL_BULLETED}}

WHAT COULD BE IMPROVED
======================
{{IMPROVEMENTS_BULLETED}}

ACTION ITEMS
============
{{ACTION_ITEMS_WITH_OWNERS}}

ATTENDEES
=========
{{INCIDENT_RESPONDERS}}

RCA Meeting: {{RCA_DATE_TIME}}

---
Incident Commander: {{COMMANDER_NAME}}
Date: {{SUMMARY_DATE}}
```

### Public Post-Incident Summary (Status Page)

```
Incident Report: {{INCIDENT_TITLE}}

**Date:** {{INCIDENT_DATE}}
**Duration:** {{DURATION}}
**Severity:** {{SEVERITY_LABEL}}

SUMMARY
=======
{{PUBLIC_SUMMARY}}

IMPACT
======
{{PUBLIC_IMPACT_DESCRIPTION}}

WHAT HAPPENED
=============
{{PUBLIC_WHAT_HAPPENED}}

HOW WE FIXED IT
===============
{{PUBLIC_HOW_FIXED}}

PREVENTION
==========
{{PUBLIC_PREVENTION}}

We deeply regret any inconvenience this caused. We've conducted a thorough review and implemented changes to prevent this from happening again.

If you have any questions about this incident, please contact us at support@partsfinder.com.
```

---

## Communication Channel Selection Guide

| Situation | Primary Channel | Secondary Channel | Notes |
|-----------|----------------|-------------------|-------|
| P0 Initial Alert | Slack #incidents + PagerDuty | Phone call | Alert all teams |
| P1 Initial Alert | Slack #incidents + PagerDuty | Email team leads | Alert relevant team |
| P2 Initial Alert | Slack team channel | Email | Create ticket |
| Customer Notification | Email | Status page | In-app for critical |
| Executive Notification | Slack DM | Phone | Prepare briefing doc |
| Board Notification | Email | Phone meeting | Only for major incidents |
| Status Page Update | Status page | Tweet (optional) | For public incidents |
| Resolution Notification | All channels used | N/A | Close all loops |
| Post-Incident Review | Email + Documentation | Slack summary | Schedule meeting |

---

## Communication Best Practices

### General Guidelines

1. **Be Timely:**
   - P0: Initial update within 5 minutes
   - P1: Initial update within 15 minutes
   - P2: Initial update within 1 hour

2. **Be Clear and Concise:**
   - Avoid jargon for external communications
   - Use plain language
   - Focus on impact, not technical details

3. **Be Transparent:**
   - Don't hide the severity
   - Acknowledge what we don't know
   - Provide accurate estimates or say "unknown"

4. **Be Consistent:**
   - Use standard templates
   - Keep terminology consistent
   - Update all channels

5. **Be Empathetic:**
   - Acknowledge customer impact
   - Apologize sincerely
   - Show you care

### Do's and Don'ts

**DO:**
✅ Communicate frequently during incidents
✅ Be honest about what you know and don't know
✅ Provide next update times and stick to them
✅ Use multiple channels for critical incidents
✅ Have one person manage communications
✅ Keep records of all communications
✅ Get approvals for external communications

**DON'T:**
❌ Use technical jargon with customers
❌ Blame individuals or teams
❌ Speculate on root cause prematurely
❌ Overpromise on ETAs
❌ Ignore negative feedback
❌ Skip status updates
❌ Share sensitive internal information externally

---

## Related Documents

- [Incident Classification Framework](./01-incident-classification-framework.md)
- [Incident Response Procedures](./02-incident-response-procedures.md)
- [Escalation & On-Call Management](./03-escalation-oncall-management.md)
- [Runbooks](../runbooks/)
- [Post-Incident Review Process](./05-post-incident-review-process.md)
