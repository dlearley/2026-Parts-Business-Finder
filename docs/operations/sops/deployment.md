---
title: Deployment Standard Operating Procedure
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: medium
---

# Deployment Standard Operating Procedure (SOP)

## Purpose
This document outlines the step-by-step procedures for deploying changes to the staging and production environments, ensuring consistency, safety, and reliability.

## Pre-deployment Checklist
- [ ] All tests passed in CI/CD pipeline.
- [ ] Code review completed and approved.
- [ ] Deployment window confirmed (avoiding peak hours if possible).
- [ ] Stakeholders notified via Slack channel `#ops-announcements`.
- [ ] Rollback plan verified.
- [ ] Staging environment verified with the current build.

## Deployment Procedures

### 1. Staging Deployment
Staging deployments are triggered automatically upon merging to the `develop` branch.
- **Command**: `git push origin develop`
- **Verification**: Check health endpoints at `https://api.staging.example.com/health`.

### 2. Production Deployment
Production deployments require manual approval and are triggered from the `main` branch.

#### Step 1: Tag the Release
```bash
git checkout main
git merge develop
git tag -a v1.x.x -m "Release version 1.x.x"
git push origin v1.x.x
```

#### Step 2: Trigger Deployment
Use the CI/CD dashboard (e.g., GitHub Actions or GitLab CI) to trigger the production deployment job for the specific tag.

#### Step 3: Automation Monitoring
Monitor the deployment logs for any failures.
```bash
# Example command to check K8s rollout status
kubectl rollout status deployment/api-service -n production
```

## Rollback Procedures
If post-deployment verification fails:

1. **Immediate Rollback**: Trigger the rollback job in CI/CD to the previous stable tag.
2. **Manual Rollback**:
   ```bash
   kubectl rollout undo deployment/api-service -n production
   ```
3. **Notify**: Update the `#ops-announcements` channel about the rollback and incident.

## Post-deployment Verification Steps
- [ ] Verify health check: `curl -f https://api.example.com/health`
- [ ] Monitor Error Rates in Grafana Dashboard.
- [ ] Check logs for unusual patterns: `kubectl logs -l app=api-service -n production --tail=100`
- [ ] Smoke test key business flows (Login, Checkout, etc.).

## Communication Templates

### Deployment Start
> 🚀 **Starting Deployment: [Service Name] v[Version]**
> - **Environment**: Production
> - **Estimated Duration**: 10 minutes
> - **Impact**: No expected downtime.

### Deployment Complete
> ✅ **Deployment Complete: [Service Name] v[Version]**
> - **Environment**: Production
> - **Status**: Success
> - **Verification**: All health checks passed.

### Deployment Failed/Rollback
> ⚠️ **Deployment Failed: [Service Name] v[Version]**
> - **Environment**: Production
> - **Action**: Rolling back to v[Previous Version]
> - **Incident Report**: [Link to Issue]
