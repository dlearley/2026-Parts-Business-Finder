# Lab 1: Deployment Procedures

## Overview

Hands-on lab exercise to practice deploying the application through the complete CI/CD pipeline, executing smoke tests, and verifying deployment success.

**Duration**: 60 minutes  
**Difficulty**: Intermediate  
**Prerequisites**: Access to staging environment, kubectl configured

## Learning Objectives

By the end of this lab, you will be able to:
- Execute a deployment through the CI/CD pipeline
- Monitor deployment progress
- Verify deployment success
- Execute smoke tests
- Troubleshoot deployment issues

## Lab Environment

- **Environment**: Staging
- **Namespace**: staging
- **Application**: main-app
- **Current Version**: v1.0.0
- **Target Version**: v1.1.0

## Exercise 1: Pre-Deployment Verification

### Task 1.1: Check Current System State

```bash
# 1. Check current deployment version
kubectl get deployment app-deployment -n staging -o jsonpath='{.spec.template.spec.containers[0].image}'

# 2. Check pod status
kubectl get pods -n staging -l app=main-app

# 3. Check current health
curl https://staging.example.com/health

# 4. Record baseline metrics
# Open monitoring dashboard and note:
# - Current error rate
# - Current response time P95
# - Current request rate
```

**Expected Results**:
- Current version: v1.0.0
- All pods in Running state
- Health check returns {"status": "healthy"}

**Questions**:
1. How many pods are currently running?
2. What is the current CPU/memory utilization?
3. What is the current error rate?

---

### Task 1.2: Review Deployment Plan

```bash
# 1. Review changes in v1.1.0
git log v1.0.0..v1.1.0 --oneline

# 2. Check for database migrations
./migrate pending

# 3. Review deployment manifest
cat k8s/staging/deployment-v1.1.0.yaml

# 4. Identify any configuration changes
diff k8s/staging/deployment-v1.0.0.yaml k8s/staging/deployment-v1.1.0.yaml
```

**Questions**:
1. What are the major changes in v1.1.0?
2. Are there any database migrations?
3. Are there any configuration changes?
4. What is the deployment strategy (rolling, blue-green, canary)?

---

## Exercise 2: Execute Deployment

### Task 2.1: Trigger Deployment

**Option A: CI/CD Pipeline Deployment** (Preferred)

```bash
# 1. Trigger deployment via CI/CD
# Method depends on your CI/CD system:

# GitHub Actions:
gh workflow run deploy.yml -f environment=staging -f version=v1.1.0

# GitLab CI:
# Push tag or trigger pipeline through UI

# Jenkins:
# Trigger build through Jenkins UI or CLI

# 2. Monitor pipeline progress
# Open CI/CD dashboard and watch pipeline stages
```

**Option B: Manual Deployment**

```bash
# 1. Apply new deployment
kubectl apply -f k8s/staging/deployment-v1.1.0.yaml

# 2. Watch rollout progress
kubectl rollout status deployment/app-deployment -n staging
```

---

### Task 2.2: Monitor Deployment Progress

```bash
# 1. Watch pods being created and terminated
watch kubectl get pods -n staging -l app=main-app

# 2. Monitor rollout status
kubectl rollout status deployment/app-deployment -n staging

# 3. Check events for any issues
kubectl get events -n staging --sort-by='.lastTimestamp' | tail -20

# 4. Monitor logs from new pods
kubectl logs -f -l app=main-app,version=v1.1.0 -n staging

# 5. Watch metrics dashboard
# Open monitoring dashboard and watch:
# - Error rate (should stay < 0.1%)
# - Response time (should stay within SLO)
# - Resource utilization
```

**Expected Timeline**:
- New pods start creating: 0-30 seconds
- New pods become Ready: 30-60 seconds
- Old pods terminate: 60-90 seconds
- Rollout complete: 2-3 minutes

**Questions**:
1. How long did the rollout take?
2. Were there any errors during rollout?
3. Did all pods start successfully on first try?
4. Did error rate spike during deployment?

---

## Exercise 3: Post-Deployment Verification

### Task 3.1: Health Checks

```bash
# 1. Verify deployment completed
kubectl rollout status deployment/app-deployment -n staging

# 2. Check all pods are running new version
kubectl get pods -n staging -l app=main-app -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.containers[0].image}{"\n"}{end}'

# 3. Execute health checks
curl https://staging.example.com/health
# Expected: {"status": "healthy", "version": "v1.1.0"}

curl https://staging.example.com/ready
# Expected: {"status": "ready"}

curl https://staging.example.com/health/db
# Expected: {"database": "connected"}

curl https://staging.example.com/health/cache
# Expected: {"cache": "connected"}

# 4. Check for errors in logs
kubectl logs -l app=main-app --tail=100 -n staging | grep -i error
# Should see no errors

# 5. Verify version deployed correctly
kubectl describe deployment app-deployment -n staging | grep Image
# Should show v1.1.0
```

**Checklist**:
- [ ] Rollout status shows "successfully rolled out"
- [ ] All pods running v1.1.0
- [ ] Health endpoint returns healthy
- [ ] Database connectivity confirmed
- [ ] Cache connectivity confirmed
- [ ] No errors in recent logs

---

### Task 3.2: Smoke Tests

```bash
# 1. Run automated smoke test suite
./scripts/smoke-tests.sh staging

# 2. Manual smoke tests
# Test authentication
curl -X POST https://staging.example.com/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  -v

# 3. Test critical API endpoint
export AUTH_TOKEN="<token from login>"
curl -H "Authorization: Bearer $AUTH_TOKEN" \
  https://staging.example.com/api/v1/users/me

# 4. Test data write operation
curl -X POST https://staging.example.com/api/v1/items \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Item","description":"Created during lab"}'

# 5. Test data read operation
curl -H "Authorization: Bearer $AUTH_TOKEN" \
  https://staging.example.com/api/v1/items

# 6. Test new feature (if applicable in v1.1.0)
# Execute tests specific to new features
```

**Expected Results**:
- Authentication succeeds and returns token
- User profile endpoint returns data
- Item creation succeeds
- Item retrieval returns created item
- All smoke tests pass

---

### Task 3.3: Performance Verification

```bash
# 1. Check metrics in monitoring dashboard
# Compare to baseline noted in Exercise 1
# Verify:
# - Error rate < 0.1%
# - Response time P95 < [SLO]ms
# - Request rate returned to normal
# - CPU utilization < 70%
# - Memory utilization < 80%

# 2. Run basic load test (optional)
# Generate traffic to verify performance under load
ab -n 1000 -c 10 https://staging.example.com/api/v1/health

# 3. Check database performance
# No significant increase in query time
# Connection pool healthy
```

**Questions**:
1. Has error rate increased after deployment?
2. Has response time degraded?
3. Is resource utilization normal?
4. Are there any performance concerns?

---

## Exercise 4: Deployment Validation

### Task 4.1: Database Migration Verification (if applicable)

```bash
# 1. Check migration status
./migrate version

# 2. Verify new schema changes
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "\d"
# Look for new tables or columns

# 3. Validate data integrity
./scripts/verify-data-integrity.sh

# 4. Check for any migration errors
# Review migration logs
```

---

### Task 4.2: Feature Verification

```bash
# 1. Test new features in v1.1.0
# (List specific features to test)

# 2. Verify backward compatibility
# Test that existing features still work

# 3. Check feature flags (if applicable)
curl https://staging.example.com/api/v1/feature-flags \
  -H "Authorization: Bearer $AUTH_TOKEN"

# 4. Verify no regressions
# Test critical user journeys
```

---

### Task 4.3: Documentation Verification

```bash
# 1. Verify deployment documented
# Add entry to deployment log
git log --oneline | head -5

# 2. Update change log
# Confirm CHANGELOG.md updated

# 3. Verify API documentation updated (if API changes)
# Check API documentation portal

# 4. Notify team
# Post in #deployments channel (simulation)
echo "✅ Staging deployment v1.1.0 completed successfully"
```

---

## Exercise 5: Troubleshooting Practice

### Scenario: Deployment Issues

**Your instructor will simulate one of the following issues. Practice diagnosing and resolving it:**

#### Issue 1: Pods Not Starting

```bash
# Symptom: New pods stuck in Pending or CrashLoopBackOff

# Diagnostic commands:
kubectl describe pod [pod-name] -n staging
kubectl logs [pod-name] -n staging
kubectl get events -n staging

# Possible causes:
# - Insufficient resources
# - Image pull errors
# - Configuration errors
# - Failed health checks

# Resolution steps:
# [Practice troubleshooting and resolution]
```

#### Issue 2: Health Checks Failing

```bash
# Symptom: Health endpoint returning errors

# Diagnostic commands:
curl -v https://staging.example.com/health
kubectl logs -l app=main-app --tail=50 -n staging
kubectl exec -it [pod-name] -n staging -- curl localhost:8080/health

# Possible causes:
# - Database connectivity issues
# - Missing environment variables
# - Configuration errors

# Resolution steps:
# [Practice troubleshooting and resolution]
```

#### Issue 3: High Error Rate After Deployment

```bash
# Symptom: Error rate spikes to 2% after deployment

# Diagnostic commands:
kubectl logs -l app=main-app -n staging | grep ERROR
# Check monitoring dashboard for error patterns
# Review recent code changes

# Possible causes:
# - Code bugs introduced
# - Breaking API changes
# - Configuration mismatch

# Resolution steps:
# Consider rollback: kubectl rollout undo deployment/app-deployment -n staging
```

---

## Lab Completion Checklist

- [ ] Successfully executed deployment to staging
- [ ] Monitored deployment progress
- [ ] Verified all pods running new version
- [ ] All health checks passing
- [ ] Smoke tests passing
- [ ] Performance metrics validated
- [ ] Database migrations completed (if applicable)
- [ ] New features tested
- [ ] Deployment documented
- [ ] Practiced troubleshooting scenarios

## Quiz Questions

1. What is the purpose of health checks during deployment?
2. What are the signs that a deployment should be rolled back?
3. What is the difference between liveness and readiness probes?
4. How long should you monitor after a deployment?
5. What metrics are most important to watch during deployment?

## Additional Challenges

### Challenge 1: Rollback Practice
Practice rolling back the deployment to v1.0.0 using:
```bash
kubectl rollout undo deployment/app-deployment -n staging
```
Verify rollback was successful.

### Challenge 2: Blue-Green Deployment
Deploy v1.1.0 using a blue-green deployment strategy instead of rolling update.

### Challenge 3: Canary Deployment
Deploy v1.1.0 to 10% of pods first, verify health, then deploy to remaining pods.

## Lab Report

Document your lab experience:

**Deployment Summary**:
- Start time: _______
- End time: _______
- Duration: _______
- Issues encountered: _______
- Resolution steps: _______
- Lessons learned: _______

**Instructor Sign-Off**:
- Engineer Name: _______
- Completion Date: _______
- Instructor: _______
- Status: ☐ Pass  ☐ Needs Improvement

## Next Steps

- Complete [Lab 2: Rollback Procedures](./lab-02-rollback.md)
- Review [Deployment Runbook](../../docs/runbooks/deployment.md)
- Practice deployment in your own time
