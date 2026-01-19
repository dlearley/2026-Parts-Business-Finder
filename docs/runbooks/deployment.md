# Deployment Runbook

## Overview

This runbook provides step-by-step procedures for deploying the application to production, including pre-deployment checks, deployment execution, and post-deployment validation.

## Pre-Deployment Checklist

### Code Readiness
- [ ] All code changes merged to main branch
- [ ] All CI/CD pipeline tests passing
- [ ] Code review completed and approved
- [ ] Security scanning completed with no critical issues
- [ ] Performance testing completed successfully
- [ ] Load testing validates capacity requirements
- [ ] Database migrations tested in staging
- [ ] API documentation updated
- [ ] Changelog updated

### Infrastructure Readiness
- [ ] Infrastructure changes applied and tested (if applicable)
- [ ] Auto-scaling policies configured
- [ ] Load balancer health checks verified
- [ ] DNS configuration validated
- [ ] SSL/TLS certificates valid (> 30 days remaining)
- [ ] Secrets and environment variables updated
- [ ] Monitoring and alerting configured
- [ ] Log aggregation verified

### Team Readiness
- [ ] Deployment window communicated to stakeholders
- [ ] On-call team notified and available
- [ ] War room/communication channels established
- [ ] Rollback procedure reviewed
- [ ] Customer communication prepared (if needed)
- [ ] Status page ready for updates

### Backup & Rollback Preparation
- [ ] Database backup completed and verified
- [ ] Previous deployment artifacts preserved
- [ ] Rollback procedure tested in staging
- [ ] Rollback criteria defined
- [ ] Rollback decision-maker identified

## Deployment Procedure

### Step 1: Pre-Deployment Communication

**Action**: Notify stakeholders of deployment start

**Commands**:
```bash
# Update status page (if applicable)
# Post in team communication channel
# Example Slack message:
"🚀 Production deployment starting for release v[X.Y.Z]
Deployment window: [HH:MM - HH:MM UTC]
On-call: @[engineer-name]
Status: https://status.example.com"
```

**Duration**: 2 minutes

**Rollback**: N/A

---

### Step 2: Enable Maintenance Mode (Optional)

**Action**: Enable maintenance mode if required for zero-downtime deployment

**Commands**:
```bash
# If maintenance mode is needed:
kubectl apply -f k8s/maintenance-mode.yaml

# Or via API gateway:
curl -X POST https://api-admin.example.com/maintenance \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"enabled": true, "message": "Scheduled maintenance in progress"}'
```

**Duration**: 1 minute

**Rollback**: Disable maintenance mode

**Verification**:
```bash
# Check maintenance page is displayed
curl -I https://www.example.com
# Should return 503 with maintenance page
```

---

### Step 3: Database Migration (If Applicable)

**Action**: Execute database schema migrations

**Commands**:
```bash
# Connect to database migration job
kubectl create job --from=cronjob/db-migrate db-migrate-$(date +%Y%m%d-%H%M%S)

# Monitor migration progress
kubectl logs -f job/db-migrate-[timestamp]

# Or using migration tool directly:
./migrate up
# or
npm run migrate
# or
python manage.py migrate
```

**Duration**: 5-30 minutes (depending on migration complexity)

**Rollback**: Execute rollback migrations

**Verification**:
```bash
# Verify migration completed successfully
./migrate version
# or check migration status in database

# Verify data integrity
./scripts/verify-migration.sh
```

**⚠️ STOP CRITERIA**: If migration fails or data integrity check fails, STOP and initiate rollback procedure.

---

### Step 4: Deploy Application Code

**Action**: Deploy new application version

#### Option A: Kubernetes Deployment

```bash
# Apply new deployment configuration
kubectl apply -f k8s/deployment.yaml

# Monitor rollout
kubectl rollout status deployment/app-deployment -n production

# Check pod status
kubectl get pods -n production -l app=main-app
```

#### Option B: CI/CD Pipeline Deployment

```bash
# Trigger deployment via CI/CD
# (Usually through GitHub Actions, GitLab CI, or similar)

# Monitor deployment progress in CI/CD dashboard
# Check deployment logs for any errors
```

#### Option C: Blue-Green Deployment

```bash
# Deploy to green environment
kubectl apply -f k8s/deployment-green.yaml

# Verify green environment health
./scripts/health-check.sh green

# Switch traffic to green
kubectl patch service app-service -p '{"spec":{"selector":{"version":"green"}}}'

# Monitor for 5 minutes
# If successful, decommission blue environment
```

**Duration**: 5-10 minutes

**Rollback**: Revert to previous deployment version

**Verification**:
```bash
# Check all pods are running
kubectl get pods -n production

# Check deployment version
kubectl describe deployment/app-deployment -n production | grep Image

# Check pod logs for startup errors
kubectl logs -l app=main-app --tail=50
```

**⚠️ STOP CRITERIA**: If deployment fails or pods crash-loop, STOP and initiate rollback procedure.

---

### Step 5: Post-Deployment Health Checks

**Action**: Verify application health and functionality

**Health Check Commands**:
```bash
# Check API health endpoint
curl -f https://api.example.com/health
# Expected: {"status": "healthy", "version": "vX.Y.Z"}

# Check application readiness
curl -f https://api.example.com/ready
# Expected: {"status": "ready"}

# Check database connectivity
curl -f https://api.example.com/health/db
# Expected: {"database": "connected"}

# Check cache connectivity
curl -f https://api.example.com/health/cache
# Expected: {"cache": "connected"}

# Check external service integrations
curl -f https://api.example.com/health/integrations
# Expected: {"integrations": "healthy"}
```

**Smoke Test Commands**:
```bash
# Run automated smoke tests
./scripts/smoke-tests.sh production

# Or manually test critical paths:
# 1. User authentication
curl -X POST https://api.example.com/auth/login \
  -d '{"email":"test@example.com","password":"testpass"}' \
  -H "Content-Type: application/json"

# 2. Critical API endpoint
curl -H "Authorization: Bearer $TOKEN" \
  https://api.example.com/api/v1/critical-endpoint

# 3. Data write operation
curl -X POST https://api.example.com/api/v1/test-resource \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'
```

**Duration**: 5-10 minutes

**⚠️ STOP CRITERIA**: If health checks fail or smoke tests fail, STOP and initiate rollback procedure.

---

### Step 6: Monitoring Validation

**Action**: Verify metrics, logs, and alerts are functioning

**Monitoring Checks**:
```bash
# Check metrics are being collected
# Access monitoring dashboard and verify:
# - Request rate is normal
# - Error rate is < 0.1%
# - Response time is within SLO
# - Resource utilization is normal

# Check logs are being collected
# Access log aggregation system and verify:
# - Recent logs visible
# - No error spikes
# - Application version correct

# Verify alerts are active
# Check alert management system:
# - No critical alerts firing
# - Alert routing functioning
```

**Key Metrics to Monitor**:
- Request rate (should return to normal within 5 minutes)
- Error rate (should be < 0.1%)
- Response time P95 (should be < [SLO target]ms)
- Response time P99 (should be < [SLO target]ms)
- CPU utilization (should be < 70%)
- Memory utilization (should be < 80%)
- Database connections (should be normal)
- Cache hit rate (should return to baseline)

**Duration**: 10 minutes

**⚠️ STOP CRITERIA**: If error rate > 1% or response time exceeds SLO by 2x, initiate rollback procedure.

---

### Step 7: Disable Maintenance Mode (If Enabled)

**Action**: Disable maintenance mode and restore normal operations

**Commands**:
```bash
# Disable maintenance mode
kubectl delete -f k8s/maintenance-mode.yaml

# Or via API:
curl -X POST https://api-admin.example.com/maintenance \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"enabled": false}'
```

**Duration**: 1 minute

**Verification**:
```bash
# Verify site is accessible
curl -I https://www.example.com
# Should return 200 OK
```

---

### Step 8: Extended Monitoring Period

**Action**: Monitor system for extended period after deployment

**Duration**: 30-60 minutes

**Monitoring Focus**:
- Watch for gradual degradation
- Monitor error logs for new patterns
- Check database performance
- Watch for memory leaks
- Monitor external service integrations
- Track user error reports

**Escalation Criteria**:
- Error rate increases > 0.5%
- Response time degrades > 20%
- Memory usage increases steadily
- Database connection pool exhaustion
- Critical functionality broken

---

### Step 9: Post-Deployment Communication

**Action**: Notify stakeholders of successful deployment

**Commands**:
```bash
# Update status page
# Post in team communication channel
# Example Slack message:
"✅ Production deployment completed successfully for release v[X.Y.Z]
Deployment duration: [X] minutes
Status: All systems operational
Monitoring: Continuing for next 60 minutes
Next deployment: [Date/Time]"

# Send email notification (if applicable)
# Update deployment tracking system
```

**Duration**: 5 minutes

---

## Post-Deployment Checklist

- [ ] All health checks passing
- [ ] Smoke tests successful
- [ ] Monitoring metrics within normal ranges
- [ ] No critical alerts firing
- [ ] Logs show no errors
- [ ] Performance within SLO targets
- [ ] Database queries performing normally
- [ ] Cache functioning correctly
- [ ] External integrations working
- [ ] Maintenance mode disabled
- [ ] Team notified of completion
- [ ] Status page updated
- [ ] Deployment documented
- [ ] Artifacts tagged and versioned
- [ ] Extended monitoring in place

## Rollback Criteria

Initiate rollback immediately if:

1. **Critical Functionality Broken**
   - Core API endpoints returning errors
   - User authentication failing
   - Data operations failing
   - Payment processing broken

2. **Performance Degradation**
   - Error rate > 1%
   - Response time > 2x SLO
   - Database queries timing out
   - Memory/CPU exhaustion

3. **Data Integrity Issues**
   - Data corruption detected
   - Database inconsistencies
   - Migration failures

4. **Security Incidents**
   - Vulnerability introduced
   - Security breach detected
   - Authentication bypass discovered

5. **Business Impact**
   - Revenue-impacting issues
   - Major customer complaints
   - SLA violations
   - Regulatory compliance issues

## Rollback Procedure

See [Rollback Runbook](./rollback.md) for detailed rollback procedures.

**Quick Rollback**:
```bash
# Kubernetes rollback
kubectl rollout undo deployment/app-deployment -n production

# Verify rollback
kubectl rollout status deployment/app-deployment -n production

# Check health
curl https://api.example.com/health
```

## Common Issues & Troubleshooting

### Issue: Pods Not Starting

**Symptoms**: Pods stuck in Pending or CrashLoopBackOff

**Diagnosis**:
```bash
kubectl describe pod [pod-name] -n production
kubectl logs [pod-name] -n production
```

**Solutions**:
- Check resource limits and availability
- Verify image exists and is pullable
- Check environment variables and secrets
- Review application logs for startup errors

### Issue: Health Checks Failing

**Symptoms**: Load balancer showing unhealthy targets

**Diagnosis**:
```bash
curl -v https://api.example.com/health
kubectl logs -l app=main-app --tail=100
```

**Solutions**:
- Verify health check endpoint is correct
- Check database connectivity
- Verify external service dependencies
- Review application logs

### Issue: High Error Rate

**Symptoms**: Error rate > 1% after deployment

**Diagnosis**:
```bash
# Check error logs
kubectl logs -l app=main-app | grep ERROR

# Check monitoring dashboard
# Review error patterns
```

**Solutions**:
- Identify error source (code vs infrastructure)
- Check for missing environment variables
- Verify database migrations completed
- Consider rollback if critical

### Issue: Performance Degradation

**Symptoms**: Slow response times, high latency

**Diagnosis**:
```bash
# Check resource utilization
kubectl top pods -n production

# Check database performance
# Review slow query logs

# Check cache hit rate
```

**Solutions**:
- Scale up resources if needed
- Check for N+1 query problems
- Verify cache is working
- Review code changes for performance issues

## Emergency Contacts

| Role | Contact | Phone | Email |
|------|---------|-------|-------|
| On-Call Engineer | [Name] | [Phone] | [Email] |
| Engineering Lead | [Name] | [Phone] | [Email] |
| DevOps Lead | [Name] | [Phone] | [Email] |
| CTO | [Name] | [Phone] | [Email] |

## Communication Channels

- **Primary**: Slack #incidents
- **War Room**: Zoom link in #incidents pinned message
- **Status Page**: https://status.example.com
- **Monitoring**: [Monitoring Dashboard URL]
- **Logs**: [Log Aggregation URL]

## Related Documents

- [Rollback Runbook](./rollback.md)
- [Incident Response SOP](../sops/incident-response.md)
- [Deployment SOP](../sops/deployment.md)
- [Monitoring Runbook](./monitoring.md)
- [Database Administration Runbook](./database-admin.md)

## Deployment History

| Date | Version | Engineer | Duration | Issues |
|------|---------|----------|----------|--------|
| YYYY-MM-DD | vX.Y.Z | [Name] | 15 min | None |

## Notes

- Always test deployment procedure in staging first
- Keep deployment windows short (< 30 minutes)
- Deploy during low-traffic periods when possible
- Have rollback plan ready before starting
- Communicate clearly and frequently
- Document any deviations from this runbook
- Update runbook after each deployment with lessons learned
