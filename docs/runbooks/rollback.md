# Rollback Procedures Runbook

## Overview

This runbook describes procedures for rolling back deployments when issues are detected in production.

## When to Rollback

**Automatic Rollback Triggers** (Canary):
- Error rate > 1% for 2 minutes
- P99 latency > 5 seconds for 2 minutes
- Health check failures > 50%

**Manual Rollback Triggers**:
- Critical bug discovered post-deployment
- Performance degradation detected
- Data integrity issues
- Security vulnerability identified

## Prerequisites

- [ ] Access to Kubernetes cluster
- [ ] Access to deployment scripts
- [ ] Monitoring dashboards open
- [ ] Communication channel (Slack #incidents)

## Procedure

### Step 1: Assess Situation

```bash
# Check current deployment status
./scripts/deployment/status.sh production

# Check error rate and latency
# Open Grafana: https://grafana.parts-finder.internal/d/main-dashboard

# Check recent logs
kubectl logs -l app=parts-api -n production --tail=100 | grep -i error
```

**Decision**: Is rollback necessary?
- Yes → Continue to Step 2
- No → Monitor and investigate

### Step 2: Communicate Intent

```bash
/slack-notify #incidents "Initiating rollback of production deployment"
```

**Message Template**:
```
🔄 Production Rollback Initiated
Current Version: X.Y.Z
Reason: [High error rate / Performance degradation / Bug discovered]
Expected Duration: 5-10 minutes
Lead: @your-name
```

### Step 3: Execute Rollback

#### Option A: One-Click Rollback Script

```bash
# Rollback to previous version
./scripts/deployment/rollback.sh production

# Rollback to specific version
./scripts/deployment/rollback.sh production --version v1.2.2
```

#### Option B: Kubectl Rollback

```bash
# Rollback to previous revision
kubectl rollout undo deployment/parts-api -n production

# Rollback to specific revision
kubectl rollout undo deployment/parts-api -n production --to-revision=10

# Check rollback status
kubectl rollout status deployment/parts-api -n production
```

#### Option C: Blue-Green Switch

```bash
# If using blue-green, switch traffic back to previous environment
./scripts/deployment/switch-traffic.sh production blue

# Or via load balancer configuration
aws elbv2 modify-listener-rule --listener-arn <arn> --conditions ...
```

### Step 4: Verify Rollback

```bash
# 4.1 Check deployment status
kubectl get deployment parts-api -n production -o jsonpath='{.spec.template.spec.containers[0].image}'

# 4.2 Verify pods running previous version
kubectl get pods -n production -l app=parts-api

# 4.3 Check health endpoints
curl -s https://api.parts-finder.com/health | jq .

# 4.4 Run smoke tests
./scripts/tests/smoke-test.sh production
```

### Step 5: Monitor Recovery

```bash
# Monitor for 15 minutes minimum
# - Error rate returning to baseline
# - Latency returning to baseline
# - No new error patterns
```

**Recovery Metrics**:

| Metric | Before Rollback | After Rollback | Target |
|--------|-----------------|----------------|--------|
| Error Rate | [VALUE] | [VALUE] | < 0.1% |
| P95 Latency | [VALUE] | [VALUE] | < 500ms |
| Health Checks | [VALUE] | [VALUE] | 100% |

### Step 6: Communicate Resolution

```bash
/slack-notify #incidents "Rollback complete - Production stable"
```

**Message Template**:
```
✅ Production Rollback Complete
Rolled Back To: X.Y.Z
Current Status: Stable
Duration: X minutes
Next Steps: Root cause analysis scheduled
```

## Database Rollback

If database migration needs to be rolled back:

### Step 1: Assess Migration Impact

```bash
# Check what migrations were applied
./scripts/database/migration-status.sh production

# Determine if rollback is safe
# - Are columns being used by current code?
# - Will rollback cause data loss?
```

### Step 2: Execute Database Rollback

```bash
# Rollback last migration
./scripts/database/rollback-migration.sh production

# Or rollback to specific version
./scripts/database/rollback-migration.sh production --version 20260130120000
```

### Step 3: Verify Database State

```bash
# Check schema
./scripts/database/verify-schema.sh production

# Run data integrity checks
./scripts/database/integrity-check.sh production
```

## Configuration Rollback

If configuration change caused issues:

```bash
# View configuration history
git log --oneline infrastructure/config/

# Revert to previous configuration
git revert <commit-hash>

# Apply configuration
./scripts/config/apply.sh production
```

## Post-Rollback Actions

1. **Document the Incident**
   - Create incident ticket
   - Record timeline of events
   - Note all actions taken

2. **Root Cause Analysis**
   - Why did the deployment fail?
   - Why wasn't it caught in testing?
   - What monitoring could have detected it earlier?

3. **Fix Forward**
   - Address root cause
   - Add test coverage
   - Update deployment validation

4. **Schedule Postmortem**
   - Within 48 hours of incident
   - Blameless review
   - Action items assigned

## Verification Checklist

- [ ] Previous version deployed
- [ ] All pods healthy
- [ ] Error rate at baseline
- [ ] Latency at baseline
- [ ] Smoke tests passing
- [ ] No critical alerts
- [ ] Team notified of resolution
- [ ] Incident documented

## Troubleshooting

### Rollback Stuck

**Symptom**: Rollback not completing

**Resolution**:
```bash
# Check pod status
kubectl get pods -n production -l app=parts-api

# Force delete stuck pods
kubectl delete pods -n production -l app=parts-api --grace-period=0

# If deployment stuck
kubectl rollout restart deployment/parts-api -n production
```

### Cannot Rollback (No Previous Revision)

**Symptom**: `kubectl rollout undo` fails

**Resolution**:
```bash
# Check revision history
kubectl rollout history deployment/parts-api -n production

# If no history, deploy specific version
./scripts/deployment/deploy.sh production --version v1.2.2 --quick
```

### Database Rollback Fails

**Symptom**: Migration rollback errors

**Resolution**:
1. Do NOT force database rollback
2. Assess data state manually
3. Consider forward-fix approach
4. Escalate to database administrator

## Emergency Contacts

| Role | Contact |
|------|---------|
| On-Call Engineer | See PagerDuty |
| Database Administrator | [TBD] |
| Engineering Manager | [TBD] |

## Related Runbooks

- [Standard Deployment](deployment-standard.md)
- [Database Recovery](database-recovery.md)
- [Incident Response](incident-response.md)
