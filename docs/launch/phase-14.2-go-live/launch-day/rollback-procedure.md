# Production Rollback Procedure

**Document Type**: Emergency Runbook
**Severity**: CRITICAL - Use only when necessary
**Estimated Execution Time**: 5-10 minutes
**Rollback Authority**: Launch Commander, CTO/VP Engineering, Technical Lead

---

## ⚠️ WHEN TO USE THIS PROCEDURE

Execute rollback ONLY if:
- ✅ Complete service outage lasting >5 minutes
- ✅ Data corruption detected
- ✅ Security breach identified
- ✅ Critical functionality completely broken for >30 minutes
- ✅ Error rate exceeds 5% for >10 minutes
- ✅ Database replication failure
- ✅ Authorized by rollback authority (see above)

**DO NOT rollback for**:
- ❌ Minor bugs or cosmetic issues
- ❌ Single user reports (investigate first)
- ❌ Performance degradation that's improving
- ❌ Non-critical feature issues

---

## ROLLBACK DECISION TREE

```
Is there a CRITICAL issue? 
│
├─ NO → Don't rollback, fix forward
│
└─ YES → Can it be fixed within 15 minutes?
    │
    ├─ YES → Fix forward, don't rollback
    │
    └─ NO → Is data at risk?
        │
        ├─ YES → ROLLBACK IMMEDIATELY
        │
        └─ NO → Consult Launch Commander
            │
            └─ DECISION: ROLLBACK or FIX FORWARD
```

---

## PRE-ROLLBACK CHECKLIST

Before executing rollback, gather this information:

- [ ] **Issue Description**: _______________________________
- [ ] **Issue Detected At**: _____ (timestamp)
- [ ] **Issue Severity**: P0 / P1 / P2
- [ ] **Customer Impact**: _____ users affected
- [ ] **Data at Risk**: YES / NO
- [ ] **Attempted Fixes**: _______________________________
- [ ] **Decision Maker**: _____________ (name + authorization)
- [ ] **Rollback Decision Time**: _____ (timestamp)

---

## ROLLBACK EXECUTION STEPS

### Step 1: Announce Rollback Decision (30 seconds)

**Time**: T-0 (Start timer)

**Actions**:
```
1. Launch Commander in #launch-2024:
   "@channel ROLLBACK DECISION - Executing rollback procedure NOW"
   
2. State reason briefly:
   "Reason: [brief description of critical issue]"
   
3. Assign roles:
   "DevOps Lead: Execute rollback"
   "Database Lead: Monitor database"
   "Communications Lead: Prepare customer notification"
   "Technical Lead: Document issue"
```

- [ ] Announcement made in #launch-2024
- [ ] All team members acknowledged
- [ ] Roles assigned

---

### Step 2: Update Status Page (30 seconds)

**Time**: T+0:30

**Communications Lead Actions**:
1. Log into status page: https://status.partsfinder.com
2. Create incident
3. Update status:

```
Title: Service Issue - Reverting to Previous Version

Message:
We've identified a critical issue with our latest release and are 
reverting to the previous stable version. Service may be interrupted 
for 5-10 minutes. We apologize for the inconvenience and will update 
you shortly.

Status: Investigating → Major Outage
```

- [ ] Status page updated
- [ ] Incident created

---

### Step 3: Database Snapshot (1 minute)

**Time**: T+1:00

**Database Lead Actions**:

**CRITICAL**: Take snapshot BEFORE any rollback changes!

```bash
# AWS RDS Snapshot
aws rds create-db-snapshot \
  --db-instance-identifier partsfinder-prod \
  --db-snapshot-identifier rollback-$(date +%Y%m%d-%H%M%S)

# Or via console:
# RDS → Databases → partsfinder-prod → Actions → Take snapshot
```

- [ ] Database snapshot initiated
- [ ] Snapshot ID recorded: _________________

**Note**: Don't wait for snapshot to complete, proceed immediately to Step 4

---

### Step 4: Application Rollback (2-3 minutes)

**Time**: T+2:00

**DevOps Lead Actions**:

#### Option A: Kubernetes Deployment Rollback

```bash
# 1. Check deployment history
kubectl rollout history deployment/partsfinder-api -n production

# 2. Rollback to previous version
kubectl rollout undo deployment/partsfinder-api -n production

# 3. Verify rollback status
kubectl rollout status deployment/partsfinder-api -n production

# 4. Check pods are running
kubectl get pods -n production -l app=partsfinder-api
```

#### Option B: ECS/Fargate Rollback

```bash
# 1. Update service to previous task definition
aws ecs update-service \
  --cluster partsfinder-prod \
  --service partsfinder-api \
  --task-definition partsfinder-api:[PREVIOUS_REVISION]

# 2. Wait for service to stabilize
aws ecs wait services-stable \
  --cluster partsfinder-prod \
  --services partsfinder-api
```

#### Option C: EC2/VM Rollback

```bash
# 1. Update load balancer to previous target group
aws elbv2 modify-listener \
  --listener-arn [LISTENER_ARN] \
  --default-actions Type=forward,TargetGroupArn=[PREVIOUS_TARGET_GROUP_ARN]

# 2. Verify previous version serving traffic
curl -I https://api.partsfinder.com/health
```

#### Option D: Blue/Green Deployment Switch

```bash
# Switch DNS or load balancer back to blue environment
# (Specific commands depend on your infrastructure)
```

**Verification**:
- [ ] Rollback command executed successfully
- [ ] Previous version deployed
- [ ] Application health check passing
- [ ] Git SHA/version confirmed: _________________

---

### Step 5: DNS/Traffic Verification (1 minute)

**Time**: T+5:00

**DevOps Lead Actions**:

```bash
# 1. Verify DNS pointing to correct version
dig api.partsfinder.com

# 2. Test health endpoint
curl https://api.partsfinder.com/health

# 3. Test authentication endpoint
curl -X POST https://api.partsfinder.com/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test"}'

# 4. Verify response time
for i in {1..10}; do
  curl -w "%{time_total}\n" -o /dev/null -s https://api.partsfinder.com/health
done
```

**Expected Results**:
- [ ] Health endpoint returns 200 OK
- [ ] Application responding normally
- [ ] Response times < 200ms
- [ ] No errors in first 10 requests

---

### Step 6: Database Verification (1 minute)

**Time**: T+6:00

**Database Lead Actions**:

```sql
-- 1. Check database connectivity
SELECT 1;

-- 2. Verify critical tables accessible
SELECT COUNT(*) FROM users;
SELECT COUNT(*) FROM parts;
SELECT COUNT(*) FROM orders;

-- 3. Check for any corruption
SELECT * FROM users WHERE id IS NULL OR email IS NULL LIMIT 10;

-- 4. Verify replication status
SELECT * FROM pg_stat_replication;
```

**Verification**:
- [ ] Database accessible
- [ ] Critical tables responding
- [ ] No data corruption detected
- [ ] Replication healthy
- [ ] Connection pool normal

---

### Step 7: Monitor for 5 Minutes (5 minutes)

**Time**: T+7:00 to T+12:00

**All Teams Monitor**:

**DevOps Lead**: Watch metrics every 30 seconds
```
T+7:00: Error rate ___%, Response time ___ms
T+7:30: Error rate ___%, Response time ___ms
T+8:00: Error rate ___%, Response time ___ms
T+8:30: Error rate ___%, Response time ___ms
T+9:00: Error rate ___%, Response time ___ms
T+9:30: Error rate ___%, Response time ___ms
T+10:00: Error rate ___%, Response time ___ms
T+10:30: Error rate ___%, Response time ___ms
T+11:00: Error rate ___%, Response time ___ms
T+11:30: Error rate ___%, Response time ___ms
T+12:00: Error rate ___%, Response time ___ms
```

**Success Criteria**:
- [ ] Error rate < 0.1%
- [ ] Response time within baseline
- [ ] No new critical errors
- [ ] Database stable
- [ ] No alerts triggered

---

### Step 8: Rollback Verification (1 minute)

**Time**: T+12:00

**Launch Commander Decision**:

**If all success criteria met**:
- ✅ Rollback SUCCESSFUL
- Proceed to Step 9 (Customer Communication)

**If issues persist**:
- ❌ Rollback FAILED
- Execute emergency procedures (see below)
- Consider complete service shutdown

---

### Step 9: Customer Communication (2 minutes)

**Time**: T+13:00

**Communications Lead Actions**:

#### Update Status Page

```
Title: Service Restored - Issue Resolved

Message:
We've successfully resolved the service issue by reverting to our 
previous stable version. All services are now operational. 

We apologize for the disruption and are investigating the root cause 
to prevent future occurrences. If you experience any issues, please 
contact support@partsfinder.com.

Status: Major Outage → Operational
```

- [ ] Status page updated to "Operational"
- [ ] Incident marked as resolved

#### Send Customer Email (if impact >10 minutes)

See template: `/docs/launch/phase-14.2-go-live/templates/rollback-notification-email.md`

- [ ] Email drafted and reviewed
- [ ] Email sent to affected customers

---

### Step 10: Post-Rollback Actions (15 minutes)

**Time**: T+15:00

**Launch Commander**:
- [ ] Declare rollback complete
- [ ] Thank team for quick response
- [ ] Schedule post-mortem meeting (within 2 hours)

**Technical Lead**:
- [ ] Document issue details
- [ ] Preserve logs and error traces
- [ ] Begin root cause analysis
- [ ] Create incident report ticket

**DevOps Lead**:
- [ ] Verify all services stable
- [ ] Document rollback execution details
- [ ] Verify monitoring and alerts active

**Database Lead**:
- [ ] Verify database snapshot completed
- [ ] Document any database issues observed
- [ ] Verify data integrity

**Communications Lead**:
- [ ] Notify executives of rollback
- [ ] Prepare external communication (if needed)
- [ ] Monitor customer feedback channels

**Support Lead**:
- [ ] Alert support team of rollback
- [ ] Provide talking points for customer inquiries
- [ ] Monitor support ticket volume

---

## POST-ROLLBACK INCIDENT REPORT

**Incident Report Template**:

```
ROLLBACK INCIDENT REPORT

Incident ID: ROLLBACK-[YYYYMMDD-HHMMSS]
Date: [Date]
Time: [Time]

TIMELINE:
- Issue Detected: [Time]
- Rollback Decision: [Time]
- Rollback Started: [Time]
- Rollback Completed: [Time]
- Total Duration: [X minutes]

ISSUE DETAILS:
- Description: [What went wrong]
- Root Cause: [Why it happened]
- Impact: [Number of users affected, duration]
- Data Loss: [YES/NO - details if yes]

ROLLBACK DETAILS:
- Previous Version: [Git SHA / Version number]
- Rolled Back To: [Git SHA / Version number]
- Database Changes: [None / Reverted / Snapshot taken]
- Data Impact: [None / Restored / Lost]

VERIFICATION:
- Service Health: [Healthy / Issues]
- Error Rate After Rollback: [X%]
- Response Time After Rollback: [X ms]
- Customer Reports: [Number of complaints]

ROOT CAUSE ANALYSIS:
[Detailed analysis of what went wrong and why]

PREVENTIVE MEASURES:
1. [Action to prevent recurrence]
2. [Action to prevent recurrence]
3. [Action to prevent recurrence]

NEXT STEPS:
1. [Immediate action needed]
2. [Short-term fix]
3. [Long-term improvement]

RE-LAUNCH PLAN:
- Fix Required: [Description]
- Estimated Fix Time: [X hours/days]
- Re-testing Required: [What needs to be tested]
- Re-launch Date: [TBD / Specific date]
- Re-approval Needed: [Phase 14.1A & 14.1B sign-offs]

PREPARED BY: [Name]
DATE: [Date]
REVIEWED BY: [Name, Name, Name]
```

---

## IF ROLLBACK FAILS

### Emergency Escalation

If rollback does not resolve the issue:

1. **Immediate Actions**:
   - [ ] Update status page: "Service Unavailable - Investigating"
   - [ ] Page CTO/VP Engineering immediately
   - [ ] Assemble all senior engineers
   - [ ] Consider complete service shutdown if data at risk

2. **Emergency Options**:
   - [ ] Option A: Rollback to even earlier version
   - [ ] Option B: Restore from database backup
   - [ ] Option C: Enable maintenance mode
   - [ ] Option D: Temporary service shutdown

3. **Communication**:
   - [ ] Notify executives immediately
   - [ ] Prepare external communication
   - [ ] Contact key customers directly (enterprise)
   - [ ] Provide regular status updates (every 15 minutes)

4. **External Help**:
   - [ ] Contact cloud provider support (AWS, GCP, Azure)
   - [ ] Contact third-party vendors if their service implicated
   - [ ] Engage external consultants if needed

---

## ROLLBACK TESTING

**Test rollback procedure quarterly**:

1. Schedule during low-traffic period
2. Execute rollback in staging environment
3. Measure execution time
4. Verify all steps work as documented
5. Update procedure based on learnings
6. Train new team members on procedure

**Last Tested**: _________________
**Next Test Due**: _________________

---

## CONTACTS FOR ROLLBACK EMERGENCIES

**Rollback Authority**:
- Launch Commander: [Name] - [Phone]
- CTO/VP Engineering: [Name] - [Phone]
- Technical Lead: [Name] - [Phone]

**Technical Escalation**:
- DevOps Lead: [Name] - [Phone]
- Database Lead: [Name] - [Phone]
- Security Lead: [Name] - [Phone]

**External Contacts**:
- AWS Support: [Premium Support Number]
- Database Vendor: [Support Number]
- CDN Provider: [Emergency Support]

---

## ROLLBACK CHECKLIST SUMMARY

Quick reference checklist:

- [ ] Rollback decision made by authorized person
- [ ] Team notified in #launch-2024
- [ ] Status page updated
- [ ] Database snapshot taken
- [ ] Application rolled back to previous version
- [ ] Health checks verified
- [ ] Monitored for 5 minutes
- [ ] Rollback success verified
- [ ] Customer communication sent
- [ ] Post-rollback actions completed
- [ ] Incident report created
- [ ] Post-mortem scheduled
- [ ] Re-launch plan initiated

---

**Rollback Time Goal**: < 10 minutes from decision to verification
**Last Rollback Executed**: Never / [Date if previously used]
**Success Rate**: N/A / [X% if previously used]

**Document Version**: 1.0
**Last Updated**: 2024-01-24
**Owner**: DevOps Lead
**Review Frequency**: Quarterly
