# Deployment Runbook

## Overview
This runbook provides step-by-step procedures for deploying the Parts Finder application to production environments. Follow these procedures to ensure consistent, reliable deployments with minimal downtime and risk.

## Table of Contents
1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Deployment Procedures](#deployment-procedures)
3. [Blue-Green Deployment](#blue-green-deployment)
4. [Canary Deployment](#canary-deployment)
5. [Rolling Deployment](#rolling-deployment)
6. [Rollback Procedures](#rollback-procedures)
7. [Post-Deployment Verification](#post-deployment-verification)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Contact Information](#contact-information)

---

## Pre-Deployment Checklist

### Code & Build
- [ ] All code changes reviewed and approved
- [ ] All unit tests passing
- [ ] All integration tests passing
- [ ] Docker image built and tagged with version number
- [ ] Image pushed to container registry
- [ ] No security vulnerabilities in image scan

### Environment Preparation
- [ ] Target environment selected (staging/production)
- [ ] Database migrations prepared and reviewed
- [ ] Configuration files updated for environment
- [ ] Secrets prepared and stored securely
- [ ] Backup of current database state taken
- [ ] Sufficient resources available in target cluster

### Testing
- [ ] Smoke tests executed on staging
- [ ] Performance tests completed and passed
- [ ] Security scan completed
- [ ] User acceptance testing (UAT) signed off (if applicable)

### Monitoring & Alerting
- [ ] Monitoring dashboards prepared
- [ ] Alert rules configured
- [ ] Notification channels verified
- [ ] Logging configuration verified

### Communication
- [ ] Stakeholders notified of deployment window
- [ ] Support team aware of deployment
- [ ] Change request approved (if required)
- [ ] Deployment announcement sent

---

## Deployment Procedures

### Prerequisites
- Access to Kubernetes cluster: `kubectl configured`
- Access to container registry
- Appropriate IAM/permissions
- Deployment scripts: `/deployment/scripts/`

### Environment Variables
```bash
export NAMESPACE="parts-finder"
export APP_NAME="parts-finder"
export IMAGE_TAG="v1.x.x"
export REGISTRY="your-registry.com"
```

---

## Blue-Green Deployment

### Overview
Blue-green deployment maintains two identical production environments (blue and green). Traffic is switched between them instantly with no downtime.

### When to Use
- Major version updates
- Breaking changes
- High-risk deployments
- When instant rollback is required

### Procedure

#### Step 1: Prepare Green Environment
```bash
# Deploy new version to green
./deployment/scripts/blue-green-deploy.sh $IMAGE_TAG blue green
```

#### Step 2: Verify Green Environment
```bash
# Check deployment status
kubectl get deployment parts-finder-green -n parts-finder

# Check pods
kubectl get pods -n parts-finder -l version=green

# Check logs
kubectl logs -f -n parts-finder -l version=green
```

#### Step 3: Run Health Checks
```bash
# Get green service IP
kubectl get svc parts-finder-green-svc -n parts-finder

# Run health check
curl http://<green-service-ip>/health
```

#### Step 4: Execute Full Test Suite
```bash
# Run smoke tests
./performance-testing/load-tests/smoke-test.js

# Run integration tests
./tests/integration/run-all.sh
```

#### Step 5: Switch Traffic to Green
```bash
# Update main service to point to green
kubectl patch svc parts-finder-svc -n parts-finder \
  -p '{"spec":{"selector":{"version":"green"}}}'
```

#### Step 6: Monitor Green Environment
- Check application metrics
- Monitor error rates
- Verify traffic flow
- Watch for alerts

#### Step 7: Clean Up Blue (after monitoring period)
```bash
# Scale down blue (keep for rollback for at least 24 hours)
kubectl scale deployment parts-finder-blue -n parts-finder --replicas=0
```

### Rollback (Green to Blue)
```bash
# Instant rollback by switching back to blue
kubectl patch svc parts-finder-svc -n parts-finder \
  -p '{"spec":{"selector":{"version":"blue"}}}'
```

---

## Canary Deployment

### Overview
Canary deployment gradually rolls out new versions to a small percentage of traffic, increasing incrementally based on health metrics.

### When to Use
- Minor version updates
- When A/B testing is needed
- To minimize blast radius
- For frequent deployments

### Procedure

#### Step 1: Initial Canary Deploy (5% traffic)
```bash
# Deploy canary with 1 replica (5% of 20 total)
./deployment/scripts/canary-deploy.sh $IMAGE_TAG 6 1
```

#### Step 2: Monitor Canary Metrics (5 minutes)
- Error rates (< 5%)
- Response times (P95 < 500ms)
- Resource utilization
- Application logs

#### Step 3: Increase to 25% traffic (optional)
```bash
# Update canary weight
./deployment/scripts/canary-deploy.sh $IMAGE_TAG 6 3
```

#### Step 4: Monitor Canary Metrics (5 minutes)
- Continue monitoring for degradation
- Compare to stable version metrics

#### Step 5: Increase to 50% traffic (optional)
```bash
# Update canary weight
./deployment/scripts/canary-deploy.sh $IMAGE_TAG 6 6
```

#### Step 6: Full Rollout (100% traffic)
```bash
# Final promotion to stable
./deployment/scripts/canary-deploy.sh $IMAGE_TAG 6 6
```

### Automatic Rollback Triggers
- Error rate > 5% for 2+ minutes
- P95 latency > 1s for 5+ minutes
- Pod crash loops
- Memory/CPU limits exceeded

---

## Rolling Deployment

### Overview
Rolling deployment updates pods one at a time, maintaining service availability throughout the update process.

### When to Use
- Routine updates
- No breaking changes
- When quick deployments are needed
- For multi-service updates

### Procedure

#### Step 1: Update Deployment Image
```bash
# Set new image for rolling update
kubectl set image deployment/parts-finder \
  parts-finder=$REGISTRY/parts-finder-api:$IMAGE_TAG \
  -n parts-finder
```

#### Step 2: Monitor Rollout Progress
```bash
# Watch rollout status
kubectl rollout status deployment/parts-finder -n parts-finder

# Check rollout history
kubectl rollout history deployment/parts-finder -n parts-finder
```

#### Step 3: Verify New Pods
```bash
# Check pod status
kubectl get pods -n parts-finder -l app=parts-finder

# View logs from new pods
kubectl logs -f -n parts-finder -l app=parts-finder --tail=100
```

#### Step 4: Run Health Checks
```bash
# Verify service health
kubectl exec -n parts-finder $(kubectl get pod -n parts-finder -l app=parts-finder -o jsonpath='{.items[0].metadata.name}') \
  -- wget -qO- http://localhost:8080/health
```

### Rollback
```bash
# Undo last rollout
kubectl rollout undo deployment/parts-finder -n parts-finder

# Undo to specific revision
kubectl rollout undo deployment/parts-finder -n parts-finder --to-revision=2
```

---

## Rollback Procedures

### Blue-Green Rollback
```bash
# Switch traffic back to previous version
kubectl patch svc parts-finder-svc -n parts-finder \
  -p '{"spec":{"selector":{"version":"blue"}}}'

# Verify traffic switch
kubectl get svc parts-finder-svc -n parts-finder -o yaml | grep version
```

### Canary Rollback
```bash
# Scale down canary
kubectl scale deployment parts-finder-canary -n parts-finder --replicas=0

# Update ingress to 0% canary
kubectl patch ingress parts-finder-canary-ingress -n parts-finder \
  -p '{"metadata":{"annotations":{"nginx.ingress.kubernetes.io/canary-weight":"0"}}}'
```

### Rolling Rollback
```bash
# Rollback to previous version
kubectl rollout undo deployment/parts-finder -n parts-finder

# Monitor rollback
kubectl rollout status deployment/parts-finder -n parts-finder
```

### Database Rollback
```bash
# Identify migration to rollback
./database/scripts/rollback.sh <migration-version>

# Verify database state
./database/scripts/verify.sh
```

---

## Post-Deployment Verification

### Health Checks
```bash
# Application health
curl http://api.partsfinder.com/health

# Database connectivity
curl http://api.partsfinder.com/ready

# Application metrics
curl http://api.partsfinder.com/metrics
```

### Smoke Tests
```bash
# Run smoke test suite
./performance-testing/scripts/run-smoke-tests.sh
```

### Performance Verification
- [ ] Response times within SLA (P95 < 500ms)
- [ ] Error rates < 1%
- [ ] CPU utilization < 70%
- [ ] Memory utilization < 80%
- [ ] Database connection pool healthy
- [ ] Cache hit rate > 80%

### Functional Tests
- [ ] API endpoints responding correctly
- [ ] Database queries executing
- [ ] Cache working properly
- [ ] External integrations functioning
- [ ] Authentication/authorization working

### Monitoring Verification
- [ ] Metrics being collected
- [ ] Dashboards updating
- [ ] Alerts firing correctly
- [ ] Logs being ingested

---

## Troubleshooting Guide

### Deployment Fails to Start

**Symptoms:** Pods stuck in Pending or CrashLoopBackOff

**Diagnosis:**
```bash
# Check pod status
kubectl describe pod <pod-name> -n parts-finder

# Check pod logs
kubectl logs <pod-name> -n parts-finder

# Check events
kubectl get events -n parts-finder --sort-by='.lastTimestamp'
```

**Common Causes:**
- Insufficient resources: Increase resource requests/limits
- Image pull errors: Verify image name and registry access
- Configuration errors: Check environment variables and secrets
- Health check failures: Adjust probe thresholds or fix application issues

### Health Checks Failing

**Symptoms:** Pods marked as not ready despite running

**Diagnosis:**
```bash
# Check health endpoint
kubectl exec <pod-name> -n parts-finder -- wget -qO- http://localhost:8080/health

# Check probe configuration
kubectl get pod <pod-name> -n parts-finder -o yaml | grep -A 10 livenessProbe
```

**Solutions:**
- Adjust initialDelaySeconds
- Increase timeoutSeconds
- Check application dependencies (database, cache)
- Verify port configuration

### Performance Degradation

**Symptoms:** Increased response times, timeouts

**Diagnosis:**
```bash
# Check pod resources
kubectl top pods -n parts-finder

# Check HPA status
kubectl get hpa -n parts-finder

# Check metrics
curl http://api.partsfinder.com/metrics
```

**Solutions:**
- Scale up deployment
- Increase resource limits
- Check for memory leaks
- Review database query performance
- Check cache effectiveness

### Database Connection Issues

**Symptoms:** Application errors connecting to database

**Diagnosis:**
```bash
# Test database connection from pod
kubectl exec <pod-name> -n parts-finder -- \
  pg_isready -h postgres-primary -U partsfinder

# Check database pods
kubectl get pods -n database
```

**Solutions:**
- Verify database connection string
- Check database pod status
- Increase connection pool size
- Check network policies

---

## Contact Information

### Primary Contacts
- **DevOps Lead:** devops@company.com
- **Platform Engineer:** platform@company.com
- **Database Administrator:** dba@company.com

### Escalation
- **Level 1:** On-call engineer (pagerduty)
- **Level 2:** Engineering manager
- **Level 3:** CTO

### Communication Channels
- **Slack:** #deployments
- **Email:** deployments@company.com
- **Status Page:** status.company.com

---

## Appendix

### Useful Commands

```bash
# Get all deployments
kubectl get deployments -n parts-finder

# Get deployment history
kubectl rollout history deployment/parts-finder -n parts-finder

# Check rollout status
kubectl rollout status deployment/parts-finder -n parts-finder

# Scale deployment
kubectl scale deployment/parts-finder -n parts-finder --replicas=5

# Get service endpoints
kubectl get endpoints -n parts-finder

# Port forward to pod
kubectl port-forward <pod-name> 8080:8080 -n parts-finder

# Execute command in pod
kubectl exec -it <pod-name> -n parts-finder -- /bin/bash

# Get pod logs
kubectl logs -f <pod-name> -n parts-finder

# Get events
kubectl get events -n parts-finder --sort-by='.lastTimestamp'
```

### Deployment Metrics

| Metric | Target | Alert Threshold |
|--------|--------|------------------|
| Deployment Time | < 15 min | > 20 min |
| Downtime | 0s | > 10s |
| Rollback Time | < 1 min | > 2 min |
| Error Rate | < 1% | > 5% |
| P95 Latency | < 500ms | > 1s |
| P99 Latency | < 1s | > 2s |

---

**Document Version:** 1.0
**Last Updated:** 2025-01-25
**Next Review:** 2025-07-25
