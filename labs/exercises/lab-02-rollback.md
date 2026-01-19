# Lab 2: Rollback Procedures

## Overview

Practice executing emergency rollback procedures to restore system stability after a failed deployment.

**Duration**: 45 minutes  
**Difficulty**: Intermediate  
**Prerequisites**: Lab 1 completed, kubectl access

## Learning Objectives

- Execute rollback procedures quickly and safely
- Verify rollback success
- Understand rollback decision criteria
- Practice communication during rollback

## Exercise 1: Rollback Decision

### Scenario
A deployment to v1.2.0 has been completed, but 5 minutes later error rate spiked to 2%.

**Decision Criteria**:
- Error rate > 1% for > 2 minutes: ROLLBACK
- Response time > 2x SLO: ROLLBACK
- Critical functionality broken: ROLLBACK

**Task**: Make rollback decision and declare rollback

```bash
# Check current error rate
# (View monitoring dashboard)

# Decision: ROLLBACK

# Declare rollback in #incidents
echo "🚨 ROLLBACK INITIATED - Error rate 2% after v1.2.0 deployment"
```

## Exercise 2: Execute Quick Rollback

### Task 2.1: Application Rollback

```bash
# 1. Rollback deployment
kubectl rollout undo deployment/app-deployment -n staging

# 2. Monitor rollback progress
kubectl rollout status deployment/app-deployment -n staging

# 3. Verify pods running previous version
kubectl get pods -n staging -l app=main-app
```

### Task 2.2: Verify Rollback

```bash
# Health checks
curl https://staging.example.com/health

# Check error rate (should drop to < 0.1%)
# Monitor dashboard

# Check logs for errors
kubectl logs -l app=main-app -n staging | grep ERROR
```

## Exercise 3: Post-Rollback Activities

- [ ] Update status page
- [ ] Notify team
- [ ] Document incident
- [ ] Schedule post-incident review

**Completion Time**: _______  
**Success**: ☐ Yes  ☐ No
