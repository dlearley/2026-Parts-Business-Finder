# Issue Tracking & Triage Process

**Platform:** 2026-Parts-Business-Finder  
**Phase:** 14.4.3 - Issue Triage  
**Effective Date:** 2026-01-XX

---

## Overview

This document defines the issue classification, triage process, and tracking procedures for the launch week.

---

## Issue Classification

### P1 - Launch Blocker (Critical)

**Criteria:**
- Service completely down
- Data loss or corruption
- Security breach
- Payment processing failure
- Inability to complete core user flows

**Response Time:** Immediate  
**Resolution Target:** 1 hour  
**Action:** Immediate rollback or hotfix

**Examples:**
- API returns 500 errors for all requests
- Database corruption detected
- Unauthorized access detected
- Payment transactions failing
- Search functionality completely broken

---

### P2 - Critical (High)

**Criteria:**
- Major feature broken
- Significant performance degradation
- Workaround exists but is painful
- Affects > 25% of users

**Response Time:** 30 minutes  
**Resolution Target:** 4 hours  
**Action:** Hotfix or feature flag disable

**Examples:**
- Order creation fails intermittently
- Page load times > 5 seconds
- Checkout flow has errors
- Search results inaccurate

---

### P3 - Important (Medium)

**Criteria:**
- Minor feature issue
- Cosmetic problems
- Affects < 25% of users
- Has workaround

**Response Time:** 4 hours  
**Resolution Target:** 24 hours  
**Action:** Fix in next sprint or hotfix if trivial

**Examples:**
- UI layout issues on specific browsers
- Non-critical API errors
- Minor display issues
- Documentation errors

---

### P4 - Low

**Criteria:**
- Enhancement requests
- Documentation updates
- Nice-to-have improvements

**Response Time:** Next business day  
**Resolution Target:** Next sprint  
**Action:** Add to backlog

**Examples:**
- Feature enhancement requests
- UI/UX improvements
- Additional logging/metrics

---

## Triage Process

### Step 1: Issue Detection

**Detection Sources:**
- Automated monitoring alerts
- Customer support tickets
- Manual testing
- User feedback
- Error logs

**Initial Capture:**
```bash
# Create issue from alert
./scripts/create-issue.sh \
  --source "monitoring" \
  --alert "HighErrorRate" \
  --severity "P1"
```

---

### Step 2: Initial Triage

**Triage Checklist:**
- [ ] Issue reproducible?
- [ ] Impact scope determined?
- [ ] Severity assigned?
- [ ] Owner assigned?
- [ ] Related to launch?

**Triage Questions:**
1. What is the impact?
2. How many users affected?
3. Is there a workaround?
4. When did it start?
5. What changed recently?

---

### Step 3: Severity Assignment

```bash
#!/bin/bash
# assign-severity.sh

echo "Issue Severity Assignment"
echo "========================="
echo ""
echo "1. Is the service completely unavailable?"
select yn in "Yes" "No"; do
  case $yn in
    Yes ) SEVERITY="P1"; break;;
    No ) break;;
  esac
done

echo "2. Is a major feature broken?"
select yn in "Yes" "No"; do
  case $yn in
    Yes ) SEVERITY="P2"; break;;
    No ) break;;
  esac
done

echo "3. Is this a minor issue with a workaround?"
select yn in "Yes" "No"; do
  case $yn in
    Yes ) SEVERITY="P3"; break;;
    No ) break;;
  esac
done

echo "4. Is this an enhancement request?"
select yn in "Yes" "No"; do
  case $yn in
    Yes ) SEVERITY="P4"; break;;
    No ) break;;
  esac
done

echo ""
echo "Assigned Severity: $SEVERITY"
```

---

### Step 4: Assignment & Tracking

**Assignment Rules:**

| Severity | Assignee | Escalation Path |
|----------|----------|-----------------|
| P1 | On-Call Engineer → Engineering Lead | Immediate |
| P2 | Engineering Lead | 30 min if unresolved |
| P3 | Team Lead | Daily standup |
| P4 | Product Manager | Next sprint planning |

---

## Issue Tracking Template

### Issue Creation

```markdown
## Issue: [Brief Description]

**ID:** LAUNCH-XXX  
**Severity:** P1/P2/P3/P4  
**Status:** Open/In Progress/Resolved/Closed  
**Reporter:** @username  
**Owner:** @username  
**Detected:** YYYY-MM-DD HH:MM UTC  
**Resolved:** YYYY-MM-DD HH:MM UTC  

### Symptoms
[Describe what's happening in detail]

### Impact
- **Users Affected:** [Number or percentage]
- **Services Affected:** [List]
- **Business Impact:** [Description]
- **Duration:** [If known]

### Steps to Reproduce
1. Step 1
2. Step 2
3. Step 3

### Expected Behavior
[What should happen]

### Actual Behavior
[What is happening]

### Workaround
[If any workaround exists, document it here]

### Environment
- **Version:** 2.0.0
- **Browser:** [If applicable]
- **Region:** [If applicable]

### Logs & Evidence
```
[Relevant logs, screenshots, or metrics]
```

### Timeline
| Time | Event |
|------|-------|
| HH:MM | Issue detected |
| HH:MM | Investigation started |
| HH:MM | Root cause identified |
| HH:MM | Fix deployed |
| HH:MM | Issue resolved |

### Root Cause Analysis
[To be filled during post-mortem]

### Resolution
[How it was fixed]

### Follow-up Actions
- [ ] Action item 1
- [ ] Action item 2

### Lessons Learned
[Document insights for future prevention]
```

---

## Issue Tracking Board

### Columns

| Column | Description | SLA |
|--------|-------------|-----|
| Triage | New issues awaiting classification | 15 min |
| Backlog | Triaged issues waiting for assignment | 1 hour |
| In Progress | Actively being worked | Per severity |
| Review | Fix implemented, awaiting validation | 2 hours |
| Resolved | Fix validated and deployed | - |
| Closed | Issue closed after monitoring | 24 hours |

---

## Daily Triage Meeting

### Agenda (15 minutes)

1. **New Issues** (5 min)
   - Review issues from last 24 hours
   - Verify severity assignments
   - Confirm ownership

2. **Open Issues** (5 min)
   - Status updates
   - Blockers
   - Escalations needed

3. **Resolved Issues** (3 min)
   - Confirm resolutions
   - Document lessons learned

4. **Metrics** (2 min)
   - Issue count by severity
   - MTTR trends
   - Escalation rate

---

## Metrics & KPIs

### Launch Week Targets

| Metric | Target | Warning | Critical |
|--------|--------|---------|----------|
| P1 Issues | 0 | 1 | > 1 |
| P2 Issues | < 3 | 3-5 | > 5 |
| MTTR (P1) | < 1 hour | 1-2 hours | > 2 hours |
| MTTR (P2) | < 4 hours | 4-8 hours | > 8 hours |
| Escalation Rate | < 10% | 10-20% | > 20% |

### Reporting

**Daily Report:**
```
Launch Week - Day X Issue Report
================================

New Issues: X
- P1: X
- P2: X
- P3: X
- P4: X

Open Issues: X
Resolved Today: X

MTTR: X hours
Avg Resolution Time: X hours

Notable Issues:
- [Issue summary]
- [Issue summary]

Risks:
- [Any risks identified]
```

---

## Escalation Matrix

### Engineering Escalation

| Level | Condition | Action | Timeline |
|-------|-----------|--------|----------|
| L1 | P1 detected | On-call engineer responds | 5 min |
| L2 | P1 unresolved | Engineering Lead joins | 15 min |
| L3 | P1 critical impact | SRE Lead + Launch Lead | 30 min |
| L4 | Major incident | VP Engineering notified | 60 min |

### Business Escalation

| Level | Condition | Action | Timeline |
|-------|-----------|--------|----------|
| L1 | Customer impact | Product Manager notified | 15 min |
| L2 | > 10% users affected | Launch Lead briefed | 30 min |
| L3 | Revenue impact | Executive Sponsor notified | 1 hour |
| L4 | Public/customer comms needed | Communications team engaged | 1 hour |

---

## Communication Templates

### Issue Notification (Slack)

```
🚨 New Issue - P[1/2/3/4]

**Issue:** [Brief description]
**Impact:** [Scope]
**Owner:** @username
**Status:** Investigating

Details: [Link to issue]
```

### Status Update (Slack)

```
📊 Issue Update - LAUNCH-XXX

**Status:** [In Progress/Resolved]
**Update:** [Brief update]
**ETA:** [If known]

@username
```

### Resolution Notification (Slack)

```
✅ Issue Resolved - LAUNCH-XXX

**Issue:** [Description]
**Resolution:** [How it was fixed]
**Duration:** [Time to resolve]
**Owner:** @username

Post-mortem: [Link or scheduled]
```

---

## Sign-off

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Engineering Lead | | | |
| SRE Lead | | | |
| Product Manager | | | |
| Support Lead | | | |
