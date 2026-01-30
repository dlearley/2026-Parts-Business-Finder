# Emergency Hotfix Deployment Runbook

## Overview

This runbook describes expedited deployment procedures for critical production fixes that cannot wait for normal deployment windows.

## When to Use

- Critical security vulnerability
- Production-breaking bug affecting all users
- Data corruption or loss
- Compliance violation

## Prerequisites

- [ ] Manager approval for emergency deployment
- [ ] Fix tested locally and in staging (minimal testing acceptable)
- [ ] Rollback plan ready
- [ ] On-call engineer available
- [ ] Monitoring dashboards open

## Procedure

### Step 1: Get Approval

```bash
# Document approval in Slack
/slack-notify #incidents "Emergency hotfix requested - @manager please approve"
```

**Required Information**:
- Issue description
- User impact
- Risk assessment
- Estimated fix time

### Step 2: Prepare Hotfix

```bash
# Create hotfix branch
git checkout main
git pull
git checkout -b hotfix/critical-fix-$(date +%Y%m%d)

# Make fix
# Minimal changes only - fix the issue, nothing else

# Commit
git add .
git commit -m "HOTFIX: [Brief description of fix]"
git push origin hotfix/critical-fix-$(date +%Y%m%d)
```

### Step 3: Minimal Testing

```bash
# Run unit tests for affected code
npm run test -- --grep "affected-component"

# Deploy to staging
./scripts/deployment/deploy.sh staging --quick

# Quick smoke test
./scripts/tests/smoke-test.sh staging --critical-paths-only
```

### Step 4: Deploy to Production

```bash
# Deploy without canary (--quick flag)
./scripts/deployment/deploy.sh production --quick

# Monitor closely
watch kubectl get pods -n production -l app=parts-api
```

### Step 5: Verify Fix

```bash
# Check error rate
curl -s https://prometheus.parts-finder.internal/api/v1/query?query=error_rate

# Test affected functionality
./scripts/tests/verify-fix.sh production

# Monitor for 15 minutes minimum
```

### Step 6: Post-Deployment

```bash
# Notify team
/slack-notify #incidents "Emergency hotfix deployed - monitoring for issues"

# Document the deployment
# Create PR for hotfix branch to main
```

## Rollback

If hotfix causes issues:

```bash
./scripts/deployment/rollback.sh production
```

## Time Limits

| Stage | Max Duration |
|-------|--------------|
| Approval | 15 minutes |
| Fix development | 1 hour |
| Testing | 30 minutes |
| Deployment | 15 minutes |
| Total | 2 hours |

If fix takes longer than 2 hours, consider alternative mitigations.

## Documentation Required

After deployment:
1. Incident report
2. Hotfix PR with full description
3. Root cause analysis
4. Prevention measures

## Related Documents

- [Standard Deployment](deployment-standard.md)
- [Rollback Procedures](rollback.md)
- [Incident Response](incident-response.md)
