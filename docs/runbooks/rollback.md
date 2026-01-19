# Rollback Runbook

## Overview

This runbook provides step-by-step procedures for rolling back a failed deployment to restore service stability and functionality.

## When to Roll Back

Execute rollback immediately if deployment causes:

- **Critical functionality broken** (authentication, payments, core features)
- **Error rate > 1%** sustained for > 2 minutes
- **Response time > 2x SLO** sustained for > 5 minutes
- **Data corruption or integrity issues**
- **Security vulnerabilities introduced**
- **Database migration failures**
- **Revenue-impacting issues**
- **Major customer complaints** (> 10 in 5 minutes)

## Rollback Decision Authority

| Scenario | Authority | Escalation |
|----------|-----------|------------|
| Off-hours (automated) | On-call engineer | Notify lead next business day |
| Business hours (P1/P2) | On-call engineer + Engineering lead | CTO if revenue impact |
| Business hours (P0) | Engineering lead or CTO | Board if major impact |
| Data integrity issues | Engineering lead + DBA | CTO must approve |

## Pre-Rollback Checklist

Before initiating rollback:

- [ ] Confirm rollback criteria met
- [ ] Identify current deployment version
- [ ] Identify target rollback version
- [ ] Notify team in #incidents channel
- [ ] Activate war room (if P0/P1 incident)
- [ ] Update status page (investigating → identified)
- [ ] Verify rollback artifacts available
- [ ] Review database migration rollback (if needed)

## Rollback Procedure

### Step 1: Declare Rollback Decision

**Action**: Officially declare rollback and notify team

**Communication**:
```bash
# Post in #incidents Slack channel:
"🚨 ROLLBACK INITIATED
Version: v[X.Y.Z] → v[X.Y.Z-1]
Reason: [Brief reason]
Initiated by: @[name]
Status: https://status.example.com"
```

**Duration**: 1 minute

---

### Step 2: Update Status Page

**Action**: Update status page with incident notification

**Commands**:
```bash
# Update status page (example using API):
curl -X POST https://api.statuspage.io/v1/incidents \
  -H "Authorization: Bearer $STATUS_PAGE_API_KEY" \
  -d '{
    "incident": {
      "name": "Service degradation - rollback in progress",
      "status": "investigating",
      "impact_override": "major",
      "body": "We are rolling back a recent deployment. Service will be restored shortly."
    }
  }'
```

**Duration**: 2 minutes

---

### Step 3: Rollback Application Code

**Action**: Revert to previous stable version

#### Option A: Kubernetes Rollout Undo (Fastest)

```bash
# Rollback deployment to previous revision
kubectl rollout undo deployment/app-deployment -n production

# Monitor rollback progress
kubectl rollout status deployment/app-deployment -n production

# Verify rollback completed
kubectl get deployment app-deployment -n production

# Check pod status
kubectl get pods -n production -l app=main-app
```

**Duration**: 2-3 minutes

#### Option B: Deploy Specific Previous Version

```bash
# Deploy specific known-good version
kubectl set image deployment/app-deployment \
  app=registry.example.com/app:v[previous-version] \
  -n production

# Monitor rollout
kubectl rollout status deployment/app-deployment -n production

# Verify version
kubectl get deployment app-deployment -n production -o yaml | grep image:
```

**Duration**: 3-5 minutes

#### Option C: Blue-Green Rollback

```bash
# Switch traffic back to blue (previous) environment
kubectl patch service app-service -p '{"spec":{"selector":{"version":"blue"}}}'

# Verify traffic routing
kubectl get service app-service -n production -o yaml

# Monitor metrics for traffic shift
```

**Duration**: 1-2 minutes

**Verification**:
```bash
# Check all pods are running
kubectl get pods -n production | grep main-app

# Verify version deployed
kubectl describe deployment app-deployment -n production | grep Image

# Check for crash loops
kubectl get pods -n production -l app=main-app --field-selector status.phase=Running
```

**⚠️ CRITICAL**: If rollback itself fails, escalate immediately to engineering lead

---

### Step 4: Database Migration Rollback (If Applicable)

**⚠️ CAUTION**: Only rollback database if migration is reversible and data integrity is guaranteed

**Action**: Rollback database schema changes

```bash
# Check current migration version
./migrate version

# Rollback specific number of migrations
./migrate down 1

# Or rollback to specific version
./migrate goto [previous-version]

# Verify migration rollback
./migrate version

# Verify data integrity
./scripts/verify-data-integrity.sh
```

**Duration**: 5-30 minutes (depending on data volume)

**⚠️ STOP CRITERIA**: 
- If data loss would occur, DO NOT rollback database
- If migration is not reversible, keep database as-is and fix forward
- If uncertain, escalate to DBA immediately

**Alternatives to Database Rollback**:
- Keep database migrated, rollback application only
- Use feature flags to disable new functionality
- Fix forward with hotfix deployment
- Maintain backward compatibility

---

### Step 5: Health Check Verification

**Action**: Verify rolled-back version is healthy

**Health Checks**:
```bash
# API health endpoint
curl -f https://api.example.com/health
# Expected: {"status": "healthy", "version": "v[previous-version]"}

# Application readiness
curl -f https://api.example.com/ready
# Expected: {"status": "ready"}

# Database connectivity
curl -f https://api.example.com/health/db
# Expected: {"database": "connected"}

# Cache connectivity
curl -f https://api.example.com/health/cache
# Expected: {"cache": "connected"}
```

**Smoke Tests**:
```bash
# Run critical path smoke tests
./scripts/smoke-tests.sh production

# Test authentication
curl -X POST https://api.example.com/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test"}'

# Test core functionality
curl -H "Authorization: Bearer $TOKEN" \
  https://api.example.com/api/v1/critical-endpoint
```

**Duration**: 5 minutes

**⚠️ ESCALATION**: If health checks still fail after rollback, escalate to engineering lead immediately

---

### Step 6: Monitoring Validation

**Action**: Verify metrics have returned to normal

**Metrics to Check**:
- ✅ Error rate < 0.1%
- ✅ Response time P95 < [SLO]ms
- ✅ Response time P99 < [SLO]ms
- ✅ Request rate returned to baseline
- ✅ CPU utilization < 70%
- ✅ Memory utilization < 80%
- ✅ Database query performance normal
- ✅ Cache hit rate normal
- ✅ No critical alerts firing

**Commands**:
```bash
# Check error rate (example using monitoring API)
curl "https://monitoring.example.com/api/query?query=error_rate" \
  -H "Authorization: Bearer $MONITORING_TOKEN"

# Check response time
curl "https://monitoring.example.com/api/query?query=response_time_p95" \
  -H "Authorization: Bearer $MONITORING_TOKEN"

# Or manually check monitoring dashboard
# [Monitoring Dashboard URL]
```

**Duration**: 5-10 minutes

**Success Criteria**:
- All metrics within normal ranges for 5+ minutes
- No new errors in logs
- No customer complaints about functionality
- Performance stable and improving

---

### Step 7: Update Status Page (Resolved)

**Action**: Update status page to reflect resolution

**Commands**:
```bash
# Update status page incident to resolved
curl -X PATCH https://api.statuspage.io/v1/incidents/[incident-id] \
  -H "Authorization: Bearer $STATUS_PAGE_API_KEY" \
  -d '{
    "incident": {
      "status": "resolved",
      "body": "The issue has been resolved by rolling back to the previous stable version. All systems are now operating normally."
    }
  }'
```

**Duration**: 2 minutes

---

### Step 8: Team Communication

**Action**: Notify team of successful rollback

**Communication**:
```bash
# Post in #incidents Slack channel:
"✅ ROLLBACK COMPLETED SUCCESSFULLY
Rolled back from: v[X.Y.Z]
Rolled back to: v[X.Y.Z-1]
Duration: [X] minutes
Status: All systems operational
Metrics: Normal
Next steps: Post-incident review scheduled for [date/time]"
```

**Duration**: 2 minutes

---

### Step 9: Extended Monitoring

**Action**: Monitor system for extended period to ensure stability

**Duration**: 60 minutes minimum

**Monitoring Focus**:
- Sustained error rate < 0.1%
- Response time remains stable
- No memory leaks
- No gradual degradation
- Customer feedback positive
- No support tickets about issues

---

## Post-Rollback Checklist

After rollback completion:

- [ ] All health checks passing
- [ ] Metrics returned to normal
- [ ] Status page updated to resolved
- [ ] Team notified of completion
- [ ] Customer support team notified
- [ ] Failed deployment artifacts preserved for analysis
- [ ] Logs exported for post-incident review
- [ ] Root cause investigation initiated
- [ ] Post-incident review scheduled
- [ ] Incident documented in tracking system
- [ ] Failed deployment tagged in version control

## Post-Rollback Actions

### Immediate (Within 1 Hour)

1. **Preserve Evidence**
   ```bash
   # Export logs from failed deployment
   kubectl logs -l app=main-app --since=1h > rollback-logs-$(date +%Y%m%d-%H%M%S).log
   
   # Save metrics snapshots
   # Export error logs
   # Save deployment configuration
   ```

2. **Document Incident**
   - Create incident ticket
   - Document timeline
   - Record rollback steps taken
   - Note any deviations from runbook
   - Capture metrics screenshots

3. **Notify Stakeholders**
   - Engineering team
   - Product team
   - Customer support
   - Leadership (if P0/P1)
   - Customers (if significant impact)

### Short-Term (Within 24 Hours)

1. **Root Cause Analysis**
   - Identify what caused the failure
   - Determine why it wasn't caught in testing
   - Document contributing factors
   - Identify similar risks

2. **Fix Development**
   - Create hotfix branch if urgent
   - Develop fix for root cause
   - Add tests to prevent regression
   - Review fix thoroughly

3. **Schedule Post-Incident Review**
   - Invite all relevant participants
   - Prepare timeline and data
   - Focus on learning, not blame
   - Identify action items

### Long-Term (Within 1 Week)

1. **Prevention Measures**
   - Improve testing procedures
   - Add monitoring/alerts
   - Update deployment checklist
   - Enhance rollback procedures
   - Improve documentation

2. **Process Improvements**
   - Review why issue wasn't caught
   - Update CI/CD pipeline
   - Enhance staging environment
   - Improve smoke tests
   - Add automated rollback triggers

3. **Knowledge Sharing**
   - Share incident learnings with team
   - Update runbooks based on experience
   - Conduct training if needed
   - Update FAQs and documentation

## Common Rollback Scenarios

### Scenario 1: Application Errors

**Indicators**: High error rate, exceptions in logs, broken functionality

**Rollback Strategy**:
- Quick application rollback (Option A: kubectl rollout undo)
- No database rollback needed
- 5-minute timeline

**Verification**:
- Error rate returns to < 0.1%
- Logs show no errors
- Functionality restored

---

### Scenario 2: Performance Degradation

**Indicators**: Slow response times, high CPU/memory, timeouts

**Rollback Strategy**:
- Application rollback
- Clear caches if needed
- Check for database query issues
- 10-minute timeline

**Verification**:
- Response time returns to SLO
- Resource utilization normal
- No timeouts

---

### Scenario 3: Database Migration Failure

**Indicators**: Migration errors, data inconsistencies, query failures

**Rollback Strategy**:
- Application rollback first
- Evaluate database rollback safety
- Consult DBA before database rollback
- 30-minute timeline

**Verification**:
- Data integrity verified
- Queries executing normally
- No data loss

---

### Scenario 4: Infrastructure Changes

**Indicators**: Pods not starting, networking issues, resource problems

**Rollback Strategy**:
- Rollback infrastructure changes (Terraform/IaC)
- Rollback application if needed
- Verify resource availability
- 15-minute timeline

**Verification**:
- All pods running
- Networking functional
- Resources available

## Rollback Failure Scenarios

### If Rollback Itself Fails

**Actions**:
1. **STOP** - Don't make situation worse
2. **Escalate** immediately to engineering lead and CTO
3. **Activate war room** with all senior engineers
4. **Assess options**:
   - Manual intervention
   - Restore from backup
   - Emergency hotfix
   - Failover to DR region

5. **Document everything**
6. **Communicate transparently** with customers

### If Health Checks Still Fail After Rollback

**Possible Causes**:
- Issue existed before deployment
- Dependency failure
- Infrastructure problem
- Data corruption

**Actions**:
1. Verify previous version was stable
2. Check external dependencies
3. Check infrastructure health
4. Review recent changes (not just this deployment)
5. Consider restoring from backup

## Emergency Contacts

| Role | Name | Phone | Email | Slack |
|------|------|-------|-------|-------|
| On-Call Engineer | [Name] | [Phone] | [Email] | @handle |
| Engineering Lead | [Name] | [Phone] | [Email] | @handle |
| DevOps Lead | [Name] | [Phone] | [Email] | @handle |
| DBA | [Name] | [Phone] | [Email] | @handle |
| CTO | [Name] | [Phone] | [Email] | @handle |

## Communication Channels

- **Incidents**: Slack #incidents
- **War Room**: Zoom (link in #incidents)
- **Status Page**: https://status.example.com
- **Monitoring**: [Dashboard URL]
- **Logs**: [Log Aggregation URL]

## Related Documents

- [Deployment Runbook](./deployment.md)
- [Incident Response SOP](../sops/incident-response.md)
- [Database Administration Runbook](./database-admin.md)
- [Disaster Recovery Runbook](./disaster-recovery.md)

## Rollback Metrics

Track these metrics for continuous improvement:

- **MTTR (Mean Time To Rollback)**: Target < 10 minutes
- **Rollback Success Rate**: Target 100%
- **Rollback Frequency**: Track trend (should decrease)
- **Post-Rollback Incidents**: Target 0

## Lessons Learned

Document learnings after each rollback:

| Date | Version | Reason | Duration | Learnings | Preventions |
|------|---------|--------|----------|-----------|-------------|
| YYYY-MM-DD | vX.Y.Z | [Reason] | [X] min | [Learning] | [Prevention] |

## Runbook Maintenance

- Review after each rollback
- Update with new learnings
- Test procedures in staging quarterly
- Validate with tabletop exercises
- Keep contact information current
