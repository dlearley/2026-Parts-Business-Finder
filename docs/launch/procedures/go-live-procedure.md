# Go-Live Procedure

## Overview

Step-by-step procedure for production launch, from T-24 hours through T+24 hours post-launch.

**Launch Date**: [DATE]  
**Launch Window**: [START TIME] - [END TIME] UTC  
**Launch Coordinator**: [NAME]  
**On-Call Team**: [NAMES]

---

## Timeline Overview

```
T-24h: Final validation and preparation
T-4h:  Team sync and final checks
T-1h:  Launch window preparation
T-0:   Launch execution
T+1h:  Initial validation
T+4h:  Extended monitoring check
T+24h: First day review
```

---

## T-24 Hours: Final Validation

### Final System Health Check

**Owner**: DevOps Lead  
**Duration**: 2 hours

#### Staging Environment Validation
```bash
# 1. Run full test suite
npm test
pytest
# or equivalent

# 2. Run smoke tests
./scripts/smoke-tests.sh staging

# 3. Verify monitoring
curl https://staging.example.com/health
curl https://staging.example.com/ready

# 4. Check metrics dashboard
# Verify all metrics being collected

# 5. Test alerts
# Trigger test alert and verify receipt
```

#### Production Infrastructure Validation
```bash
# 1. Verify infrastructure deployed
kubectl get nodes
kubectl get pods --all-namespaces
terraform plan # Should show no changes

# 2. Verify SSL certificates
openssl s_client -connect example.com:443 -servername example.com | openssl x509 -noout -dates

# 3. Verify DNS
dig example.com
nslookup example.com

# 4. Verify load balancer health
# Check load balancer dashboard

# 5. Test connectivity
curl -I https://example.com/health
```

#### Database Final Preparation
```bash
# 1. Final backup
pg_dump -h $DB_HOST -U $DB_USER -Fc -f pre-launch-backup-$(date +%Y%m%d).dump $DB_NAME

# 2. Verify backup
pg_restore --list pre-launch-backup-$(date +%Y%m%d).dump

# 3. Upload to secure storage
aws s3 cp pre-launch-backup-$(date +%Y%m%d).dump s3://backups/critical/

# 4. Verify replication
SELECT client_addr, state, sync_state FROM pg_stat_replication;

# 5. Check database performance
# Review slow query log
# Verify no long-running queries
```

**Checklist**:
- [ ] Staging tests passing
- [ ] Production infrastructure ready
- [ ] Database backed up and verified
- [ ] Monitoring functioning
- [ ] Alerts tested
- [ ] DNS configured correctly
- [ ] SSL certificates valid

---

### Team Readiness Verification

**Owner**: Engineering Lead  
**Duration**: 1 hour

#### Team Sync Meeting
- Review go-live procedure
- Confirm roles and responsibilities
- Review rollback criteria
- Verify emergency contacts
- Test communication channels

#### On-Call Readiness
- [ ] On-call schedule confirmed
- [ ] On-call engineers briefed
- [ ] Escalation paths verified
- [ ] Emergency contacts current
- [ ] War room link tested
- [ ] All team members have necessary access

#### Communication Preparation
- [ ] Status page prepared
- [ ] Internal announcement drafted
- [ ] Customer communication drafted
- [ ] Support team briefed
- [ ] Leadership notified of timeline

**Checklist**:
- [ ] All team members briefed
- [ ] On-call team confirmed
- [ ] Communication prepared
- [ ] Rollback procedure reviewed

---

## T-4 Hours: Launch Preparation

### Pre-Launch Team Sync

**Owner**: Launch Coordinator  
**Duration**: 30 minutes

**Agenda**:
1. Final system status review
2. Confirm launch timeline
3. Review success criteria
4. Review rollback criteria
5. Final questions and concerns

### Final Deployment Verification

```bash
# 1. Verify deployment artifacts ready
docker images | grep production-v[X.Y.Z]

# 2. Verify database migrations ready
./migrate version
# Confirm at correct version

# 3. Verify infrastructure-as-code current
terraform plan
# Should show no changes needed

# 4. Verify secrets deployed
# Check secret store for all required secrets

# 5. Final smoke test in staging
./scripts/smoke-tests.sh staging
```

**Checklist**:
- [ ] Team sync completed
- [ ] Deployment artifacts verified
- [ ] Database migrations ready
- [ ] Infrastructure current
- [ ] Secrets verified

---

## T-1 Hour: Launch Window Preparation

### Pre-Launch Activities

**Owner**: Launch Coordinator

#### Activate Communication Channels
```bash
# 1. Post in #launch-updates Slack channel
"🚀 Launch Window Opening in 60 Minutes
Launch: v[X.Y.Z]
Window: [START] - [END] UTC
Status: Preparing
Team Lead: @[name]
On-Call: @[names]
Updates: Every 15 minutes"

# 2. Update status page to scheduled maintenance (if applicable)
# 3. Notify customer support team
# 4. Join war room / video conference
```

#### Enable Launch Mode Monitoring
```bash
# 1. Open all monitoring dashboards
# - System overview
# - Application performance
# - Infrastructure health
# - Database metrics

# 2. Set up log tailing
kubectl logs -f -l app=main-app -n production

# 3. Prepare metrics collection
# Take screenshots of baseline metrics

# 4. Clear alert queue
# Ensure clean slate for launch alerts
```

#### Final Health Checks
```bash
# Check all systems green
curl https://api.example.com/health
# Response: {"status": "healthy"}

# Check infrastructure
kubectl get pods -n production
# All pods should be Running

# Check database
psql -h $DB_HOST -U $DB_USER -c "SELECT 1"
# Should connect successfully

# Check external dependencies
curl https://api.external-service.com/health
```

**Checklist**:
- [ ] Communication channels activated
- [ ] Monitoring dashboards ready
- [ ] Logs tailing
- [ ] Final health checks passing
- [ ] Team standing by

---

## T-0: Launch Execution

### Launch Start (T+0 minutes)

**Owner**: Launch Coordinator

#### 1. Launch Announcement
```bash
# Post in #launch-updates
"🚀 LAUNCH STARTING NOW
Time: [HH:MM UTC]
Version: v[X.Y.Z]
Status: In Progress
Next Update: T+5 minutes"
```

**Duration**: 1 minute

---

### Pre-Deployment Final Check (T+1 minute)

**Owner**: DevOps Lead

```bash
# 1. Final production health check
curl -f https://api.example.com/health || echo "Health check failed!"

# 2. Check resource availability
kubectl top nodes
kubectl top pods -n production

# 3. Verify no ongoing incidents
# Check monitoring dashboards for any alerts

# 4. Confirm go/no-go
# If any issues, STOP and troubleshoot
```

**Go/No-Go Decision**: ☐ GO  ☐ NO-GO

**Duration**: 2 minutes

---

### Database Migration (T+3 minutes)

**Owner**: DBA / DevOps Lead  
**Note**: Skip if no database changes

```bash
# 1. Execute database migration
kubectl create job --from=cronjob/db-migrate db-migrate-launch-$(date +%Y%m%d)

# 2. Monitor migration
kubectl logs -f job/db-migrate-launch-[timestamp]

# 3. Verify migration success
./migrate version

# 4. Quick data integrity check
./scripts/verify-migration.sh

# 5. Document migration completion time
```

**Stop Criteria**: If migration fails or takes > 10 minutes, execute rollback

**Duration**: 5-10 minutes

**Checklist**:
- [ ] Migration executed successfully
- [ ] Migration version verified
- [ ] Data integrity validated
- [ ] Migration time documented

---

### Application Deployment (T+8 minutes)

**Owner**: DevOps Lead

```bash
# 1. Deploy new version
kubectl apply -f k8s/production/deployment-v[X.Y.Z].yaml

# Or using Helm
helm upgrade --install myapp ./charts/myapp -f values-production.yaml

# 2. Monitor rollout
kubectl rollout status deployment/app-deployment -n production

# 3. Watch pods come up
watch kubectl get pods -n production -l app=main-app

# 4. Check pod logs for errors
kubectl logs -l app=main-app --tail=50 -n production | grep -i error

# 5. Verify all pods running
kubectl get pods -n production -l app=main-app
# All should show Running status
```

**Stop Criteria**: If pods crash-loop or fail to start, execute rollback immediately

**Duration**: 5-7 minutes

**Checklist**:
- [ ] Deployment applied
- [ ] Rollout completed
- [ ] All pods running
- [ ] No errors in logs
- [ ] Deployment time documented

---

### Post-Deployment Smoke Tests (T+15 minutes)

**Owner**: Engineering Lead

```bash
# 1. Health check
curl -f https://api.example.com/health
# Expected: {"status": "healthy", "version": "v[X.Y.Z]"}

# 2. Readiness check
curl -f https://api.example.com/ready
# Expected: {"status": "ready"}

# 3. Database connectivity
curl -f https://api.example.com/health/db
# Expected: {"database": "connected"}

# 4. Cache connectivity
curl -f https://api.example.com/health/cache
# Expected: {"cache": "connected"}

# 5. Critical API endpoints
./scripts/smoke-tests.sh production

# 6. Authentication flow
curl -X POST https://api.example.com/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test"}'
# Should return auth token

# 7. Critical business transaction
# Execute test transaction end-to-end
```

**Stop Criteria**: If any smoke test fails, execute rollback

**Duration**: 5-10 minutes

**Checklist**:
- [ ] All health checks passing
- [ ] Smoke tests passing
- [ ] Authentication working
- [ ] Critical endpoints functional
- [ ] No errors in logs

---

### Traffic Routing / DNS Cutover (T+25 minutes)

**Owner**: DevOps Lead  
**Note**: Only if traffic routing change needed

```bash
# Option A: Update load balancer
kubectl patch service app-service -p '{"spec":{"selector":{"version":"v[X.Y.Z]"}}}'

# Option B: DNS cutover (if needed)
# Update DNS records to point to new load balancer
# Monitor DNS propagation

# Option C: Feature flag enable (gradual rollout)
curl -X POST https://api-admin.example.com/feature-flags/new-version/enable \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"rollout_percentage": 100}'

# Monitor traffic shift
# Watch for error rate increase
```

**Duration**: 2-5 minutes

---

### Launch Completion Announcement (T+30 minutes)

**Owner**: Launch Coordinator

```bash
# Post in #launch-updates
"✅ LAUNCH COMPLETED
Time: [HH:MM UTC]
Duration: 30 minutes
Version: v[X.Y.Z]
Status: Monitoring
Health: All checks passing
Next Update: T+1 hour"

# Update status page (if in maintenance mode)
# Mark as operational

# Notify customer support team
# Notify leadership
```

**Checklist**:
- [ ] Launch completed on time
- [ ] All systems operational
- [ ] Team notified
- [ ] Status page updated

---

## T+1 Hour: Initial Validation

### Metrics Review

**Owner**: Engineering Lead

**Key Metrics to Validate**:
```
✓ Error rate: < 0.1% (current: ___%)
✓ P95 response time: < [SLO]ms (current: ___ms)
✓ P99 response time: < [SLO]ms (current: ___ms)
✓ Request rate: Returning to normal (current: ___ req/s)
✓ CPU utilization: < 70% (current: ___%)
✓ Memory utilization: < 80% (current: ___%)
✓ Database query time: Normal (avg: ___ms)
✓ Cache hit rate: > 80% (current: ___%)
```

### Issue Triage

**Review**:
- [ ] Any alerts fired?
- [ ] Any errors in logs?
- [ ] Any customer reports?
- [ ] Any support tickets?
- [ ] Any performance degradation?

**Action**: Document any issues and prioritize

### Status Update

```bash
# Post in #launch-updates
"UPDATE: T+1 Hour
Status: Monitoring
Health: [Status]
Error Rate: [X]%
Response Time P95: [Y]ms
Issues: [None / List issues]
Next Update: T+4 hours"
```

**Checklist**:
- [ ] Metrics reviewed
- [ ] Issues triaged
- [ ] Status update posted
- [ ] No critical issues

---

## T+4 Hours: Extended Monitoring

### Performance Trend Analysis

**Owner**: Engineering Lead / SRE

- Review performance trends over 4 hours
- Identify any gradual degradation
- Check for memory leaks
- Verify auto-scaling working as expected
- Review capacity utilization

### Customer Feedback Review

- Check support tickets
- Review customer feedback channels
- Monitor social media mentions
- Check error tracking for user-reported issues

### Optimization Opportunities

- Identify any performance bottlenecks
- Note any optimization opportunities
- Plan for any necessary hotfixes

**Checklist**:
- [ ] Performance trends stable
- [ ] No gradual degradation
- [ ] Customer feedback positive
- [ ] No memory leaks detected

---

## T+24 Hours: First Day Review

### Metrics Summary

**Document**:
- Total requests processed
- Average error rate over 24h
- Average response time P95/P99
- Peak traffic handled
- Any incidents or issues
- Uptime percentage

### Incident Review

- Any incidents during launch?
- Any rollbacks required?
- Any hotfixes deployed?
- Root causes identified?

### Success Criteria Validation

- [ ] Uptime > 99.9%
- [ ] Error rate < 0.1%
- [ ] Response time within SLO
- [ ] No data loss
- [ ] No security incidents
- [ ] Customer satisfaction positive

### Team Debrief

**Schedule**: 1-hour meeting at T+24h

**Agenda**:
1. Review launch execution
2. What went well
3. What could be improved
4. Action items for next launch
5. Team recognition and thanks

### Post-Launch Communication

```bash
# Post final launch update
"✅ LAUNCH SUCCESS - 24 Hour Update
Launched: [Date/Time]
Uptime: [X]%
Requests: [Y total]
Error Rate: [Z]%
Status: All systems operational
Issues: [Summary]
Team: Thank you to @[all team members]
Post-Launch Review: [Scheduled date/time]"
```

**Checklist**:
- [ ] 24-hour metrics documented
- [ ] Success criteria validated
- [ ] Team debrief scheduled
- [ ] Final communication sent
- [ ] Launch documentation complete

---

## Rollback Criteria During Launch

Execute immediate rollback if:

1. **Error rate > 1%** for > 2 minutes
2. **Response time > 2x SLO** for > 5 minutes
3. **Smoke tests fail** after deployment
4. **Database migration fails** or data corruption detected
5. **Pods crash-looping** or failing to start
6. **Critical functionality broken** (auth, payments, core features)
7. **Security vulnerability** introduced

**Rollback Decision**: Engineering Lead or CTO

**Rollback Procedure**: See [Rollback Runbook](../../runbooks/rollback.md)

---

## Emergency Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| Launch Coordinator | [Name] | [Phone] | [Email] |
| Engineering Lead | [Name] | [Phone] | [Email] |
| DevOps Lead | [Name] | [Phone] | [Email] |
| DBA | [Name] | [Phone] | [Email] |
| On-Call Engineer 1 | [Name] | [Phone] | [Email] |
| On-Call Engineer 2 | [Name] | [Phone] | [Email] |
| CTO | [Name] | [Phone] | [Email] |

---

## Communication Channels

- **Launch Updates**: Slack #launch-updates
- **Incidents**: Slack #incidents
- **War Room**: [Zoom Link]
- **Status Page**: https://status.example.com
- **Monitoring**: [Dashboard URL]
- **Logs**: [Log System URL]

---

## Success!

Congratulations on a successful launch! 🎉

Remember to:
- Continue monitoring for 1 week
- Schedule post-launch retrospective
- Document lessons learned
- Update runbooks based on experience
- Recognize and thank the team
