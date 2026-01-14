# Deployment Guide

## Overview

This document describes the deployment strategies, architecture, and procedures for the 2026 Parts Business Finder application.

## Deployment Architecture

```
Code Push → GitHub → GitHub Actions CI/CD
  ↓
Lint & Test → Build Docker Image
  ↓
Push to Container Registry → Run Integration Tests
  ↓
Deploy to Staging → Smoke Tests → Manual Approval
  ↓
Deploy to Production (Blue-Green)
  ↓
Health Checks → Switch Traffic → Monitor
  ↓
Post-Deployment Verification → Complete
```

## Deployment Strategies

### 1. Blue-Green Deployment (Production)

**Characteristics:**
- Two identical production environments (blue and green)
- Deploy to inactive environment
- Switch traffic after health checks
- Quick rollback by switching back
- Zero downtime capability
- Rollback in seconds

**When to Use:**
- Production deployments
- Critical updates requiring quick rollback capability
- Major version releases

**Procedure:**
```bash
# Deploy new version to green environment (if blue is active)
./scripts/deploy/deploy-production.sh <version>

# Traffic is automatically switched after health checks
# Monitor deployment for 5 minutes
# Auto-rollback triggered if issues detected
```

### 2. Canary Deployment

**Characteristics:**
- Route small % of traffic to new version (5-10%)
- Monitor metrics and error rates
- Gradually increase traffic (25%, 50%, 100%)
- Automatic rollback on errors
- Safe for gradual rollout
- Detect issues early

**When to Use:**
- High-risk changes
- Major feature rollouts
- A/B testing scenarios

**Procedure:**
```bash
# Enable canary mode
export CANARY_PERCENTAGE=10
./scripts/deploy/deploy-canary.sh <version>

# Monitor and gradually increase
./scripts/deploy/increase-canary.sh 25
./scripts/deploy/increase-canary.sh 50
./scripts/deploy/increase-canary.sh 100
```

### 3. Rolling Deployment (Staging)

**Characteristics:**
- Update servers one at a time
- Maintain availability throughout
- Progressive rollout
- Graceful shutdown handling
- Health check validation

**When to Use:**
- Staging environment
- Development environment
- Low-risk updates

**Procedure:**
```bash
./scripts/deploy/deploy-staging.sh <version>
```

## Environments

### Development
- **URL:** `https://dev.parts-finder.example.com`
- **Database:** Single-AZ RDS
- **Instances:** 1 ECS task
- **Purpose:** Active development and testing

### Staging
- **URL:** `https://staging.parts-finder.example.com`
- **Database:** Single-AZ RDS with daily backups
- **Instances:** 2 ECS tasks
- **Purpose:** Pre-production validation, UAT

### Production
- **URL:** `https://parts-finder.example.com`
- **Database:** Multi-AZ RDS with 30-day backups
- **Instances:** 3+ ECS tasks with auto-scaling
- **Purpose:** Live production environment

## Deployment Workflow

### Prerequisites
- Code merged to appropriate branch (develop/main)
- All tests passing
- Security scans passed
- Code review approved (2+ approvers for production)

### Staging Deployment (Automatic)

Triggered on push to `develop` branch:

1. **Build & Test** (5-10 minutes)
   - Lint and type check
   - Unit tests
   - Integration tests
   - E2E tests
   - Security scans

2. **Build Image** (3-5 minutes)
   - Docker build
   - Push to registry
   - Image vulnerability scan

3. **Deploy** (5-10 minutes)
   - Update ECS service
   - Wait for service stabilization
   - Run smoke tests
   - Post-deployment checks

**Total Time:** ~15-25 minutes

### Production Deployment (Manual Approval)

Triggered on push to `main` branch:

1. **Build & Test** (same as staging)

2. **Deploy to Staging** (for final validation)

3. **Manual Approval** 
   - Review deployment summary
   - Check security scan results
   - Verify test coverage
   - Approve in GitHub Actions UI

4. **Production Deployment** (15-20 minutes)
   - Create database backup
   - Deploy to inactive environment (green)
   - Run health checks
   - Switch traffic to new environment
   - Monitor for 5 minutes
   - Auto-rollback if issues detected
   - Scale down old environment

**Total Time:** ~30-45 minutes

## Pre-Deployment Checklist

- [ ] All tests passing in CI
- [ ] Security scans completed (no critical issues)
- [ ] Database migration tested on staging
- [ ] Staging deployment successful
- [ ] Smoke tests passed on staging
- [ ] Change log updated
- [ ] Team notified of deployment
- [ ] Rollback plan reviewed
- [ ] On-call engineer available

## Post-Deployment Checklist

- [ ] Health checks passing
- [ ] All services running
- [ ] Database connectivity verified
- [ ] Cache connectivity verified
- [ ] Error rates normal
- [ ] Response times acceptable
- [ ] Key user journeys tested
- [ ] Monitoring dashboards checked
- [ ] No alerts triggered
- [ ] Deployment documented

## Rollback Procedures

### Automatic Rollback

Triggers automatically if:
- Error rate > 5% for > 2 minutes
- Availability < 95%
- P95 response time > 5 seconds
- Health checks failing

```bash
# Automatic rollback is handled by CI/CD pipeline
# No manual intervention required
```

### Manual Rollback

If you need to manually rollback:

```bash
# List recent deployments
./scripts/deploy/manual-rollback.sh list

# Rollback to specific version
./scripts/deploy/manual-rollback.sh rollback <version-id>
```

**Rollback Time:** < 5 minutes

## Database Migrations

### Development

```bash
# Create migration
npx prisma migrate dev --name <migration-name>

# Apply migration
npm run migrate:dev
```

### Staging

```bash
# Dry run
./scripts/database/migrate.sh staging --dry-run

# Apply
./scripts/database/migrate.sh staging
```

### Production

```bash
# ALWAYS test on staging first
./scripts/database/migrate.sh staging

# Backup automatically created before migration
# Dry run on production
./scripts/database/migrate.sh production --dry-run

# Apply to production
./scripts/database/migrate.sh production
```

## Monitoring During Deployment

### Key Metrics to Watch

1. **Health Checks**
   - Target: 100% healthy targets
   - Alert if: < 95%

2. **Error Rate**
   - Target: < 0.1%
   - Alert if: > 5%

3. **Response Time (P95)**
   - Target: < 500ms
   - Alert if: > 2s

4. **Request Rate**
   - Monitor for traffic anomalies
   - Verify traffic switched correctly

5. **Database Connections**
   - Monitor connection pool usage
   - Alert if: > 80%

### Monitoring Tools

- **CloudWatch:** Infrastructure metrics
- **Application logs:** ECS logs in CloudWatch
- **APM:** DataDog/New Relic (if configured)
- **Error tracking:** Sentry (if configured)

## Troubleshooting

### Deployment Fails at Build Stage

- Check build logs in GitHub Actions
- Verify dependencies are correctly specified
- Check for TypeScript errors
- Verify Docker build context

### Deployment Fails at Test Stage

- Review test logs
- Check if tests are flaky
- Verify test database connectivity
- Check for environment-specific issues

### Health Checks Failing

- Check application logs
- Verify database connectivity
- Check Redis connectivity
- Verify environment variables
- Check ECS task logs

### Traffic Switch Issues

- Verify target group health
- Check ALB listener configuration
- Review security group rules
- Verify route tables

## Best Practices

1. **Always deploy to staging first**
2. **Run full test suite before production**
3. **Monitor deployments actively for first 10 minutes**
4. **Keep rollback procedure ready**
5. **Document any deployment issues**
6. **Communicate with team during production deployments**
7. **Schedule high-risk deployments during low-traffic periods**
8. **Maintain deployment audit trail**

## Emergency Procedures

### Complete System Outage

1. Check AWS service health dashboard
2. Verify ECS cluster status
3. Check database connectivity
4. Review recent deployments
5. Rollback to last known good version
6. Activate incident response procedure

### Database Issues

1. Check RDS instance status
2. Verify connection limits
3. Check for long-running queries
4. Review recent migrations
5. Consider restoring from backup

## Support Contacts

- **DevOps Team:** devops@parts-finder.example.com
- **On-Call Engineer:** +1-XXX-XXX-XXXX
- **AWS Support:** Enterprise Support ticket
- **Incident Response:** Slack #incidents

## Additional Resources

- [Operations Manual](OPERATIONS.md)
- [Disaster Recovery Plan](DISASTER_RECOVERY.md)
- [Runbooks](runbooks/)
- [Troubleshooting Guide](TROUBLESHOOTING.md)
