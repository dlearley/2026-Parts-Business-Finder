# Standard Deployment Runbook

## Overview

This runbook describes the standard procedure for deploying new versions of the Parts Business Finder platform to production.

## Prerequisites

- [ ] All tests passing in CI/CD pipeline
- [ ] Security scan completed with no critical vulnerabilities
- [ ] Deployment approved (automated or manual approval)
- [ ] Database migrations tested in staging
- [ ] Access to deployment tools and monitoring dashboards

## Deployment Windows

| Type | Schedule | Duration |
|------|----------|----------|
| Standard | Weekdays 10:00-16:00 | 15-30 min |
| Blackout | Fridays after 14:00, weekends | N/A |

## Procedure

### Step 1: Pre-Deployment Checks

```bash
# 1.1 Verify current production status
./scripts/deployment/status.sh production

# 1.2 Check for active incidents
# Review #incidents Slack channel and PagerDuty

# 1.3 Verify staging deployment successful
./scripts/deployment/status.sh staging

# 1.4 Confirm monitoring dashboards accessible
# Open Grafana: https://grafana.parts-finder.internal
```

**Expected Result**: All services healthy, no active incidents, staging verified.

### Step 2: Notify Team

```bash
# 2.1 Post deployment notification
/slack-notify #deployments "Starting production deployment of version X.Y.Z"
```

**Message Template**:
```
🚀 Production Deployment Starting
Version: X.Y.Z
Engineer: @your-name
Changes: [link to changelog]
ETA: 15-30 minutes
```

### Step 3: Execute Deployment

```bash
# 3.1 Run deployment script with canary
./scripts/deployment/deploy.sh production --canary

# This will:
# - Deploy to 5% of traffic
# - Wait 5 minutes, monitor error rate
# - Deploy to 25% of traffic
# - Wait 10 minutes, monitor error rate
# - Deploy to 50% of traffic
# - Wait 15 minutes, monitor error rate
# - Deploy to 100% of traffic
```

**Monitor During Deployment**:
- Grafana Dashboard: Error rate, latency, throughput
- Application logs: Watch for errors
- Canary metrics: Compare canary vs. baseline

### Step 4: Monitor Canary Stages

#### Stage 1: 5% Traffic (5 minutes)
```bash
# Check canary metrics
kubectl get canary parts-api -n production -o yaml

# Watch error rate
# Threshold: Error rate < 1%
```

#### Stage 2: 25% Traffic (10 minutes)
```bash
# Continue monitoring
# Check: P99 latency < 3s, error rate < 0.5%
```

#### Stage 3: 50% Traffic (15 minutes)
```bash
# Continue monitoring
# Check: All metrics within baseline
```

#### Stage 4: 100% Traffic (Complete)
```bash
# Deployment complete
# Verify all pods running new version
kubectl get pods -n production -l app=parts-api -o wide
```

### Step 5: Post-Deployment Verification

```bash
# 5.1 Verify deployment status
./scripts/deployment/status.sh production

# 5.2 Run smoke tests
./scripts/tests/smoke-test.sh production

# 5.3 Check critical paths
# - Homepage loads
# - Parts search works
# - Checkout flow works

# 5.4 Verify metrics
# - Error rate back to baseline
# - Latency normal
# - Throughput normal
```

### Step 6: Notify Completion

```bash
/slack-notify #deployments "Production deployment complete"
```

**Message Template**:
```
✅ Production Deployment Complete
Version: X.Y.Z
Duration: X minutes
Status: Success
Monitoring: No anomalies detected
```

## Verification Checklist

- [ ] All pods running new version
- [ ] Health checks passing
- [ ] Error rate < 0.1%
- [ ] P95 latency < 500ms
- [ ] Smoke tests passing
- [ ] No critical alerts triggered

## Rollback

If any issues detected during deployment:

```bash
# Automatic rollback (canary)
# - Canary automatically rolls back if error rate > 1%

# Manual rollback
./scripts/deployment/rollback.sh production

# Verify rollback
./scripts/deployment/status.sh production
```

See [Rollback Runbook](rollback.md) for detailed procedures.

## Troubleshooting

### Deployment Stuck

**Symptom**: Deployment not progressing past canary stage

**Resolution**:
```bash
# Check canary status
kubectl describe canary parts-api -n production

# Check pod events
kubectl get events -n production --sort-by='.lastTimestamp'

# If needed, manually abort
kubectl delete canary parts-api -n production
./scripts/deployment/rollback.sh production
```

### High Error Rate During Canary

**Symptom**: Error rate exceeds threshold during canary

**Resolution**:
1. Canary should auto-rollback
2. If not, manual rollback: `./scripts/deployment/rollback.sh production`
3. Investigate error logs
4. Fix issue and redeploy

### Pods Not Starting

**Symptom**: New pods stuck in Pending or CrashLoopBackOff

**Resolution**:
```bash
# Check pod status
kubectl describe pod <pod-name> -n production

# Check logs
kubectl logs <pod-name> -n production

# Common causes:
# - Resource limits too low
# - Failed health checks
# - Missing config/secrets
# - Image pull errors
```

## Appendix

### Deployment Script Options

```bash
./scripts/deployment/deploy.sh <environment> [options]

Options:
  --canary        Use canary deployment (default)
  --quick         Skip canary, deploy immediately
  --version       Deploy specific version
  --dry-run       Show what would be deployed
```

### Related Runbooks

- [Emergency Hotfix Deployment](deployment-hotfix.md)
- [Rollback Procedures](rollback.md)
- [Database Migration](database-migration.md)
