# Post-Incident Review Process

## Overview

This document outlines the post-incident review process for Parts Business Finder, including root cause analysis (RCA) templates, meeting agendas, action item tracking, timeline reconstruction procedures, blameless culture guidelines, and lessons learned documentation.

---

## Principles of Post-Incident Reviews

### Blameless Culture

**Core Philosophy:**
- Incidents are caused by systems and processes, not individuals
- Focus on what happened, not who is responsible
- Encourage open discussion of mistakes without fear of retribution
- Learn from failures to prevent recurrence
- Treat every incident as an opportunity for improvement

**Guidelines for Blameless Reviews:**
- Never ask "Who caused this?" or "Who made this mistake?"
- Always ask "How did our systems allow this to happen?"
- Focus on the timeline and decisions made
- Discuss the conditions that led to the incident
- Assume everyone was acting with good intentions

**What Blameless Does NOT Mean:**
- Ignoring negligence or willful misconduct
- Not addressing repeat issues from the same individual
- Skipping action items or improvements
- Avoiding accountability for learning and improvement

**When Blameless Culture is Challenged:**
- Document the concern and set it aside for separate discussion
- Keep focus on the incident itself during RCA
- Address personnel issues separately with HR/Management
- Remember: "No malicious intent" is the default assumption

---

## Root Cause Analysis (RCA) Template

### RCA Document Template

```markdown
# Root Cause Analysis Report

**Incident ID:** INC-{{ID}}
**Incident Title:** {{TITLE}}
**Date of Incident:** {{INCIDENT_DATE}}
**Date of Report:** {{REPORT_DATE}}
**Report Author:** {{AUTHOR}}

## Executive Summary

{{2-3 paragraph summary of the incident, impact, and resolution for stakeholders}}

---

## Incident Overview

| Field | Value |
|-------|-------|
| Incident ID | INC-{{ID}} |
| Severity | P{{SEVERITY}} |
| Duration | {{DURATION}} |
| First Detected | {{DETECTION_TIME}} |
| Incident Commander | {{COMMANDER}} |
| Primary Investigator | {{INVESTIGATOR}} |
| RCA Author | {{AUTHOR}} |

---

## Impact Assessment

### Customer Impact
- Number of customers affected: {{CUSTOMER_COUNT}}
- Percentage of user base: {{PERCENTAGE}}%
- Affected regions: {{REGIONS}}
- High-value customers affected: {{ENTERPRISE_CUSTOMERS}}

### Business Impact
- Revenue impact: ${{REVENUE_IMPACT}}
- SLA breaches: {{SLA_COUNT}}
- Customer complaints: {{COMPLAINT_COUNT}}
- Media coverage: {{MEDIA_COVERAGE}}

### Operational Impact
- Systems affected:
  - {{SYSTEM_1}} - {{IMPACT}}
  - {{SYSTEM_2}} - {{IMPACT}}
  - {{SYSTEM_3}} - {{IMPACT}}

---

## Timeline

| Time (UTC) | Event | Source |
|------------|-------|--------|
| {{TIME_1}} | {{EVENT_1}} | {{SOURCE_1}} |
| {{TIME_2}} | {{EVENT_2}} | {{SOURCE_2}} |
| {{TIME_3}} | {{EVENT_3}} | {{SOURCE_3}} |
| ... | ... | ... |

### Timeline Narrative

{{Detailed narrative of the incident progression, including detection, investigation, mitigation, and resolution}}

---

## Root Cause Analysis

### Immediate Trigger
{{What directly caused the incident symptoms}}

### Contributing Factors

#### Primary Root Cause
{{The fundamental cause that allowed the incident to occur - typically a system design, process, or training issue}}

#### Secondary Root Causes
{{Additional factors that contributed to the incident}}

#### Tertiary Factors
{{Conditions or circumstances that made the incident more likely or severe}}

### Root Cause Analysis Methods Used
{{Method used - e.g., 5 Whys, Fishbone, etc.}}

#### 5 Whys Analysis

{{Example 1}}
1. Why did {{SYMBOL}} occur?
   - {{ANSWER}}
2. Why did that happen?
   - {{ANSWER}}
3. Why did that happen?
   - {{ANSWER}}
4. Why did that happen?
   - {{ANSWER}}
5. Why did that happen?
   - {{ROOT_CAUSE}}

#### Fishbone Diagram Categories
- People: {{FINDINGS}}
- Process: {{FINDINGS}}
- Technology: {{FINDINGS}}
- Environment: {{FINDINGS}}
- Management: {{FINDINGS}}

---

## Detection and Response

### How Was the Incident Detected?
{{Monitoring, customer reports, internal reports, etc.}}

### Detection Time: {{TTD}}
{{Was detection timely? Could it have been faster?}}

### Response Timeline
- Time to acknowledge: {{T_ACKNOWLEDGE}}
- Time to investigate: {{T_INVESTIGATE}}
- Time to mitigate: {{T_MITIGATE}}
- Time to resolve: {{T_RESOLVE}}

### Response Effectiveness
{{Was the response effective? What went well? What could be improved?}}

---

## Resolution

### What Was Done to Fix the Immediate Problem?
{{Description of the fix applied}}

### Was the Fix Permanent or Temporary?
{{If temporary, what permanent fix is needed?}}

### How Was the Fix Verified?
{{Testing, monitoring, customer validation, etc.}}

---

## Gaps and Failures

### Monitoring and Alerting Gaps
- {{GAP_1}}
- {{GAP_2}}
- {{GAP_3}}

### Process Gaps
- {{GAP_1}}
- {{GAP_2}}
- {{GAP_3}}

### Documentation Gaps
- {{GAP_1}}
- {{GAP_2}}
- {{GAP_3}}

### Knowledge Gaps
- {{GAP_1}}
- {{GAP_2}}
- {{GAP_3}}

---

## What Went Well

{{List what worked well during the incident response}}

- ✅ {{POSITIVE_1}}
- ✅ {{POSITIVE_2}}
- ✅ {{POSITIVE_3}}

---

## What Could Be Improved

{{List what could be improved}}

- ⚠️ {{IMPROVEMENT_1}}
- ⚠️ {{IMPROVEMENT_2}}
- ⚠️ {{IMPROVEMENT_3}}

---

## Action Items

| ID | Action Item | Priority | Owner | Due Date | Status |
|----|-------------|----------|--------|----------|--------|
| AI-001 | {{ACTION_1}} | P{{PRIORITY}} | @{{OWNER}} | {{DATE}} | {{STATUS}} |
| AI-002 | {{ACTION_2}} | P{{PRIORITY}} | @{{OWNER}} | {{DATE}} | {{STATUS}} |
| AI-003 | {{ACTION_3}} | P{{PRIORITY}} | @{{OWNER}} | {{DATE}} | {{STATUS}} |

### Action Item Categories

#### Preventive Actions
{{Actions that will prevent similar incidents}}

#### Detection Improvements
{{Actions that will improve detection time}}

#### Response Improvements
{{Actions that will improve response effectiveness}}

#### Documentation Updates
{{Documentation that needs to be updated}}

#### Training Needs
{{Training that would help prevent recurrence}}

---

## Preventive Measures

### Short-term (0-30 days)
- {{MEASURE_1}}
- {{MEASURE_2}}

### Medium-term (30-90 days)
- {{MEASURE_1}}
- {{MEASURE_2}}

### Long-term (90+ days)
- {{MEASURE_1}}
- {{MEASURE_2}}

---

## Lessons Learned

### Technical Lessons
- {{LESSON_1}}
- {{LESSON_2}}

### Process Lessons
- {{LESSON_1}}
- {{LESSON_2}}

### Organizational Lessons
- {{LESSON_1}}
- {{LESSON_2}}

---

## Related Incidents

| Incident ID | Date | Similarity | Link |
|-------------|------|------------|------|
| INC-{{ID}} | {{DATE}} | {{SIMILARITY}} | {{LINK}} |
| INC-{{ID}} | {{DATE}} | {{SIMILARITY}} | {{LINK}} |

### Pattern Analysis
{{Is this part of a pattern of similar incidents? If so, what is the pattern?}}

---

## Attachments

- [Incident Timeline]({{TIMELINE_LINK}})
- [Logs and Screenshots]({{LOGS_LINK}})
- [Monitoring Data]({{MONITORING_LINK}})
- [War Room Transcript]({{TRANSCRIPT_LINK}})

---

## Approval

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Incident Commander | | | |
| Engineering Lead | | | |
| RCA Author | | | |

---

## Distribution

This report has been shared with:
- Engineering Team
- Product Team
- Management
- {{OTHER_STAKEHOLDERS}}
```

---

## RCA Meeting Agenda

### Meeting Preparation (Before Meeting)

**Incident Commander Responsibilities:**
- Draft the RCA document with as much detail as possible
- Gather all incident-related data (logs, metrics, transcripts)
- Invite all incident responders
- Send agenda and materials 24 hours before meeting
- Book meeting room and set up screen sharing

**Meeting Logistics:**
- **Duration:** 60-90 minutes (P0/P1), 30-45 minutes (P2/P3)
- **Attendees:** All incident responders, plus relevant team members
- **Location:** Conference room with video conferencing
- **Recording:** Record session for future reference

### Meeting Agenda

**Introduction (5 minutes)**
- Welcome and purpose of meeting
- Review of blameless culture principles
- Ground rules for discussion
- Attendee introductions

**Incident Overview (10 minutes)**
- Brief summary of incident
- Impact assessment
- Timeline review
- Current status

**Timeline Reconstruction (15-20 minutes)**
- Walk through incident timeline
- Collect additional details from participants
- Clarify sequences of events
- Document key decision points

**Root Cause Analysis (15-20 minutes)**
- Identify immediate triggers
- Apply 5 Whys or other analysis method
- Identify contributing factors
- Reach consensus on root causes

**Response Evaluation (10 minutes)**
- What went well?
- What could be improved?
- Detection and response timeline analysis
- Communication effectiveness

**Action Item Generation (15-20 minutes)**
- Brainstorm preventive actions
- Identify detection improvements
- Define response improvements
- Assign owners and due dates

**Documentation Updates (5 minutes)**
- Identify what documentation needs updating
- Runbook updates needed
- Training needs identified

**Lessons Learned (5 minutes)**
- Key takeaways
- Patterns identified
- Recommendations for the organization

**Next Steps and Closing (5 minutes)**
- Review action items and owners
- Set follow-up meeting date
- Thank participants

---

## Timeline Reconstruction Procedure

### Data Collection

**Sources to Collect:**

1. **Monitoring Data**
   - Prometheus/Grafana screenshots
   - Datadog dashboards
   - CloudWatch metrics
   - Alert history

2. **Logs**
   - Application logs (ELK, CloudWatch Logs)
   - System logs
   - Database logs
   - CDN logs
   - WAF logs

3. **Deployments and Changes**
   - Git commits
   - CI/CD deployment logs
   - Configuration changes
   - Infrastructure changes (Terraform state)

4. **Communication Records**
   - Slack war room transcript
   - Email communications
   - Status page updates
   - Customer communications

5. **External Information**
   - Third-party service status pages
   - Cloud provider incident reports
   - Network provider status

### Timeline Construction

**Step 1: Create Timeline Spreadsheet**

Create a spreadsheet with columns:
- Timestamp (UTC)
- Timestamp (Relative to incident start)
- Event/Action
- Source
- Actor/Responder
- Impact Assessment
- Notes

**Step 2: Populate Timeline**

Working backwards from resolution:

1. **Resolution Time**
   - Mark when incident was declared resolved
   - Note what was done to resolve

2. **Mitigation Time**
   - Mark when mitigation was applied
   - Document what mitigation was tried

3. **Investigation Phase**
   - Mark key investigation activities
   - Note diagnostics performed
   - Document findings

4. **Detection Time**
   - Mark when incident was first detected
   - Note how it was detected
   - Document initial symptoms

5. **Root Cause Origin**
   - Work backwards to find the actual start
   - May be earlier than detection time

**Step 3: Enrich Timeline**

For each event:
- Add context from multiple sources
- Note decisions made
- Document assumptions
- Link to supporting evidence

**Step 4: Validate Timeline**

- Review with incident responders
- Check for gaps or inconsistencies
- Verify timestamps across sources
- Identify missing information

**Timeline Reconstruction Commands**

```bash
# Get deployment history around incident time
git log --since="2024-01-15 14:00:00" --until="2024-01-15 16:00:00" --pretty=format:"%h %ad %s" --date=iso

# Get Kubernetes events
kubectl get events --sort-by='.lastTimestamp' --since-time="2024-01-15T14:00:00Z"

# Get application logs
kubectl logs -l app=api --since-time="2024-01-15T14:00:00Z" --until-time="2024-01-15T16:00:00Z"

# Get CloudWatch logs (AWS CLI)
aws logs filter-log-events \
  --log-group-name /aws/lambda/api \
  --start-time 1705334400000 \
  --end-time 1705341600000

# Get Prometheus query results
curl -G 'http://prometheus:9090/api/v1/query_range' \
  --data-urlencode 'query=rate(http_requests_total{status=~"5.."}[5m])' \
  --data-urlencode 'start=1705334400' \
  --data-urlencode 'end=1705341600' \
  --data-urlencode 'step=60'
```

### Timeline Narrative

After reconstructing the timeline, write a narrative that tells the story of the incident:

**Example:**
```
At 14:32:00 UTC, our monitoring system detected a spike in 5xx errors from the API gateway,
rising from a baseline of 0.1% to 45%. The alert was sent to the on-call engineer via PagerDuty.

At 14:33:15 UTC, the on-call engineer acknowledged the alert and began investigation.
Initial checks showed that all application pods were running, but database queries were timing out.

At 14:35:00 UTC, the incident was declared and a war room channel was created.
The engineering team was notified and began gathering in the channel.

At 14:40:00 UTC, investigation revealed that a recent deployment (commit abc1234) had
introduced a bug in the database connection pooling logic, causing all connections to be
exhausted quickly.

At 14:45:00 UTC, the team decided to roll back the deployment to the previous version.

At 14:52:00 UTC, the rollback was completed and error rates began to decrease.

At 15:15:00 UTC, error rates returned to normal levels and the incident was declared resolved.
```

---

## Action Item Tracking

### Action Item Lifecycle

```
Created → Assigned → In Progress → Completed → Verified → Closed
```

### Action Item Categories

**Preventive Actions (P)**
- Actions that directly address the root cause
- Changes to prevent recurrence
- System/process improvements

**Detection Actions (D)**
- Monitoring improvements
- Alert enhancements
- Earlier detection mechanisms

**Response Actions (R)**
- Runbook updates
- Training improvements
- Tool enhancements
- Process improvements

**Documentation Actions (DOC)**
- Runbook creation or updates
- Architecture documentation
- Process documentation
- Knowledge base articles

**Training Actions (T)**
- Training sessions needed
- Knowledge sharing
- Documentation for onboarding

### Action Item Prioritization

**P0 - Critical**
- Must be completed within 7 days
- Directly addresses critical root cause
- High risk of recurrence if not completed
- Assign to most available engineer

**P1 - High**
- Must be completed within 30 days
- Important preventive or detection improvement
- Medium risk of recurrence if not completed
- Assign during next sprint

**P2 - Medium**
- Should be completed within 90 days
- Important but not urgent improvements
- Lower risk of recurrence
- Assign to backlog

**P3 - Low**
- Can be completed when resources available
- Nice-to-have improvements
- Low risk of recurrence
- Add to backlog for prioritization

### Action Item Tracking Template

| ID | Description | Category | Priority | Owner | Created | Due Date | Status | Blocked By | Verification |
|----|-------------|----------|----------|--------|---------|----------|--------|------------|-------------|
| AI-001 | Implement database connection pool monitoring | D | P1 | @user1 | 2024-01-16 | 2024-01-30 | In Progress | - | Alert configured and tested |
| AI-002 | Update deployment pipeline with connection testing | P | P1 | @user2 | 2024-01-16 | 2024-01-30 | Assigned | AI-003 | Test suite validates connection pooling |
| AI-003 | Create integration test for connection pool behavior | P | P2 | @user1 | 2024-01-16 | 2024-03-15 | Not Started | - | Test passes in CI/CD |

### Action Item Verification

For each completed action item, define verification criteria:

**Example:**
```
Action: Implement database connection pool monitoring

Verification Criteria:
1. New Prometheus alert configured for connection pool >80% usage
2. Alert tested in staging environment
3. Alert fires as expected in test scenario
4. Runbook updated to include connection pool troubleshooting
5. Team trained on new alert and runbook

Verified By: @user2
Verified Date: 2024-01-28
Evidence: Screenshots of alert firing, runbook update link
```

---

## Lessons Learned Documentation

### Lessons Learned Repository

All lessons learned should be captured in a centralized knowledge base:
- Category: Technical, Process, Organizational, Communication
- Tags: incident type, system, severity
- Related incidents and action items
- Searchable for future reference

### Lessons Learned Sharing

**Internal Sharing:**
- Post in Slack #lessons-learned channel
- Include in team newsletters
- Discuss in engineering all-hands
- Add to onboarding training materials

**External Sharing (when appropriate):**
- Blog post for major incidents
- Conference talks (anonymous details)
- Open source contributions from lessons
- Industry best practices sharing

### Quarterly Lessons Learned Review

Every quarter, review all lessons learned from the quarter:
- Identify patterns across incidents
- Assess effectiveness of preventive actions
- Update incident management procedures based on insights
- Share insights with executive team

---

## Post-Incident Review Checklist

### Immediate Follow-Up (Within 24 Hours)

- [ ] Schedule RCA meeting
- [ ] Gather all incident data
- [ ] Create draft RCA document
- [ ] Invite meeting participants
- [ ] Send meeting agenda

### During RCA Meeting

- [ ] Review incident timeline
- [ ] Identify root causes
- [ ] Generate action items
- [ ] Assign action item owners
- [ ] Document lessons learned

### After RCA Meeting (Within 1 Week)

- [ ] Complete RCA document
- [ ] Review and approve with stakeholders
- [ ] Post RCA in knowledge base
- [ ] Create action items in tracking system
- [ ] Share lessons learned with team

### Follow-Up (Within 30 Days)

- [ ] Verify P0/P1 action items completed
- [ ] Update documentation as needed
- [ ] Conduct any needed training
- [ ] Close incident ticket

### Long-Term Follow-Up (Within 90 Days)

- [ ] Verify all action items completed
- [ ] Assess effectiveness of preventive measures
- [ ] Update incident management procedures if needed
- [ ] Share patterns with executive team

---

## Related Documents

- [Incident Classification Framework](./01-incident-classification-framework.md)
- [Incident Response Procedures](./02-incident-response-procedures.md)
- [Escalation & On-Call Management](./03-escalation-oncall-management.md)
- [Communication Templates](./04-communication-templates.md)
- [Runbooks](../runbooks/)
- [Business Continuity & Disaster Recovery](../dr/01-bc-dr-overview.md)
