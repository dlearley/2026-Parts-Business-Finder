# Deployment Runbook

## Purpose

Step-by-step procedures for deploying the application to staging and production.

## Pre-Deployment Checklist

- [ ] All tests passing in CI
- [ ] Code review approved (2+ approvers for production)
- [ ] Security scans passed
- [ ] Database migrations tested on staging
- [ ] Team notified of deployment
- [ ] On-call engineer available
- [ ] Rollback plan reviewed

## Staging Deployment

**Trigger:** Push to `develop` branch

**Duration:** ~15-25 minutes

**Automatic Process:**

1. CI pipeline runs (lint, test, build)
2. Docker image built and pushed
3. ECS service updated
4. Smoke tests run automatically
5. Post-deployment checks

**Manual Verification:**

```bash
# Check deployment status
./scripts/deploy/post-deploy-checks.sh staging

# Run manual smoke tests
./scripts/deploy/smoke-tests.sh staging
```

## Production Deployment

**Trigger:** Push to `main` branch with manual approval

**Duration:** ~30-45 minutes

### Step 1: Pre-Deployment (5 minutes)

1. Verify staging deployment successful
2. Review deployment summary in GitHub Actions
3. Confirm security scans passed
4. Notify team in `#deployments`

### Step 2: Approval (manual)

1. Open GitHub Actions run
2. Review deployment details
3. Click "Approve" on production-approval job

### Step 3: Deployment (20-30 minutes)

**Automatic process:**

1. Create database backup
2. Deploy to inactive environment
3. Run health checks
4. Switch traffic
5. Monitor for 5 minutes
6. Scale down old environment

**Manual monitoring:**

```bash
# Watch deployment progress
# CI logs will show real-time status

# Check health manually (if needed)
curl https://parts-finder.example.com/api/health
```

### Step 4: Post-Deployment Verification (5-10 minutes)

```bash
# Run post-deployment checks
./scripts/deploy/post-deploy-checks.sh production

# Monitor key metrics
# - CloudWatch dashboard
# - Error tracking (Sentry)
# - Response times
```

### Step 5: Monitor (1 hour)

Actively monitor for:
- Error rate spikes
- Response time degradation
- Traffic patterns
- User reports

## Rollback Procedure

### Automatic Rollback

Triggers if:
- Error rate > 5% for > 2 minutes
- Health checks failing
- Response time > 5s (p95)

**No action required** - CI handles rollback automatically.

### Manual Rollback

```bash
# List recent deployments
./scripts/deploy/manual-rollback.sh list

# Rollback to specific version
./scripts/deploy/manual-rollback.sh rollback <version-id>

# Verify rollback
./scripts/deploy/post-deploy-checks.sh production
```

**Duration:** < 5 minutes

## Post-Deployment Checklist

- [ ] Health checks passing
- [ ] Error rate normal (< 0.1%)
- [ ] Response times acceptable (< 500ms p95)
- [ ] No alerts triggered
- [ ] Key user journeys tested
- [ ] Deployment documented in changelog
- [ ] Team notified of completion

## Troubleshooting

### Health Checks Failing

1. Check ECS task logs: `aws logs tail /ecs/parts-finder-production --follow`
2. Verify database connectivity
3. Verify Redis connectivity
4. Check environment variables

### Traffic Not Switching

1. Verify target group health
2. Check ALB listener configuration
3. Review security group rules
4. Verify `ALB_LISTENER_ARN` is correct

### Deployment Stalled

1. Check ECS service events
2. Verify task definition is valid
3. Check resource limits (CPU/Memory)
4. Review IAM execution role

## Emergency Contacts

- **On-Call Engineer:** PagerDuty
- **DevOps Team:** Slack #devops
- **AWS Support:** Enterprise Support Portal

## Related Documents

- [Deployment Guide](../DEPLOYMENT.md)
- [Rollback Procedures](../DEPLOYMENT.md#rollback-procedures)
- [Incident Response](INCIDENT_RESPONSE.md)
