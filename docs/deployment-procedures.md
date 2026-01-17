# Deployment Procedures Guide

## Overview

This guide provides comprehensive procedures for deploying the Parts Finder Platform using various deployment strategies. The platform supports multiple deployment approaches including blue-green, canary, and rolling deployments to ensure zero-downtime updates.

## Table of Contents

1. [Deployment Strategies](#deployment-strategies)
2. [Pre-Deployment Checklist](#pre-deployment-checklist)
3. [Blue-Green Deployment](#blue-green-deployment)
4. [Canary Deployment](#canary-deployment)
5. [Rolling Deployment](#rolling-deployment)
6. [Rollback Procedures](#rollback-procedures)
7. [Manual Deployment](#manual-deployment)
8. [Troubleshooting](#troubleshooting)
9. [Post-Deployment Verification](#post-deployment-verification)

## Deployment Strategies

### Blue-Green Deployment

**Best for:** Critical applications requiring zero downtime and instant rollback capability.

**Process:**
1. Deploy new version to inactive environment (green)
2. Validate green environment thoroughly
3. Switch traffic from blue to green
4. Keep blue environment for quick rollback

**Advantages:**
- Zero downtime
- Instant rollback capability
- Complete environment isolation
- Easy to validate

**Disadvantages:**
- Requires double infrastructure capacity
- Higher resource costs
- Database migration complexity

### Canary Deployment

**Best for:** Gradual rollout with real user traffic validation.

**Process:**
1. Deploy new version to canary pods
2. Route small percentage of traffic to canary
3. Monitor metrics and gradually increase traffic
4. Promote to full production if healthy

**Advantages:**
- Real-world testing with production traffic
- Automatic promotion/rollback based on metrics
- Cost-effective
- Gradual risk exposure

**Disadvantages:**
- More complex monitoring required
- Longer deployment time
- Traffic splitting dependency (Istio/Flagger)

### Rolling Deployment

**Best for:** Simple, straightforward updates with minimal complexity.

**Process:**
1. Gradually replace old pods with new ones
2. Maintain service availability throughout
3. Single deployment resource management

**Advantages:**
- Simple to implement
- No additional infrastructure required
- Kubernetes native
- Resource efficient

**Disadvantages:**
- Mixed versions during deployment
- Limited rollback options
- Potential for partial failures

## Pre-Deployment Checklist

### Prerequisites Verification

- [ ] Kubernetes cluster accessible and healthy
- [ ] Docker images built and pushed to registry
- [ ] Required secrets and ConfigMaps updated
- [ ] Database migrations reviewed and tested
- [ ] Rollback plan prepared
- [ ] Team notification sent
- [ ] Monitoring and alerting configured

### Environment Preparation

```bash
# 1. Verify cluster connectivity
kubectl cluster-info

# 2. Check namespace exists
kubectl get namespace parts-finder-production

# 3. Verify secrets and ConfigMaps
kubectl get secrets,configmaps -n parts-finder-production

# 4. Run health checks
./scripts/health-check.sh --namespace parts-finder-production
```

### Validation Steps

```bash
# 1. Validate deployment configuration
./scripts/validate-deployment.sh \
  --image parts-finder-api:v1.2.0 \
  --environment production

# 2. Check image availability
docker manifest inspect parts-finder-api:v1.2.0

# 3. Verify resource constraints
kubectl describe nodes
```

## Blue-Green Deployment

### Step-by-Step Procedure

#### 1. Pre-Deployment Setup

```bash
# Run pre-deployment hook
./hooks/pre-deployment.sh \
  --environment production \
  --version v1.2.0 \
  --strategy blue-green
```

#### 2. Execute Blue-Green Deployment

```bash
# Deploy using blue-green strategy
./scripts/deploy-blue-green.sh \
  --image parts-finder-api:v1.2.0 \
  --environment production \
  --health-check-timeout 600 \
  --validation-duration 60 \
  --auto-rollback true
```

#### 3. Monitor Deployment

```bash
# Watch deployment progress
watch -n 5 'kubectl get pods -n parts-finder-production -l app=parts-finder-api'

# Monitor logs
kubectl logs -f -n parts-finder-production -l app=parts-finder-api --tail=100
```

#### 4. Post-Deployment Verification

```bash
# Run post-deployment validation
./scripts/validate-deployment-post.sh --namespace parts-finder-production

# Run smoke tests
npm run test:smoke -- --api-endpoint https://api.parts-finder.com
```

### Manual Blue-Green Switch

If automatic switching fails:

```bash
# Determine current active environment
kubectl get deployments -n parts-finder-production -l app=parts-finder-api

# Manual service switch
kubectl patch service parts-finder-api-service -n parts-finder-production -p '{
  "spec": {
    "selector": {
      "app": "parts-finder-api",
      "environment": "green"
    }
  }
}'
```

## Canary Deployment

### Step-by-Step Procedure

#### 1. Pre-Deployment Setup

```bash
# Run pre-deployment hook
./hooks/pre-deployment.sh \
  --environment production \
  --version v1.2.0 \
  --strategy canary
```

#### 2. Execute Canary Deployment

```bash
# Deploy with canary strategy
./scripts/deploy-canary.sh \
  --image parts-finder-api:v1.2.0 \
  --environment production \
  --initial-traffic 5 \
  --max-error-rate 1.0 \
  --max-latency-p99 250 \
  --auto-promote true
```

#### 3. Manual Traffic Promotion

If auto-promotion is disabled:

```bash
# Promote to 25% traffic
./scripts/canary-promote.sh --percentage 25

# Promote to 50% traffic
./scripts/canary-promote.sh --percentage 50

# Full promotion
./scripts/canary-promote.sh --percentage 100
```

#### 4. Monitor Canary Metrics

```bash
# Check canary deployment status
kubectl get deployments -n parts-finder-production -l app=parts-finder-api

# Monitor Istio traffic split
kubectl get virtualservice parts-finder-api -n parts-finder-production -o yaml

# Check metrics (if Prometheus is available)
kubectl port-forward svc/prometheus 9090:9090 -n monitoring
# Visit http://localhost:9090 and query: canary_traffic_percentage
```

### Canary Rollback

```bash
# Emergency canary rollback
./scripts/canary-rollback.sh --namespace parts-finder-production
```

## Rolling Deployment

### Step-by-Step Procedure

#### 1. Pre-Deployment Setup

```bash
# Run pre-deployment hook
./hooks/pre-deployment.sh \
  --environment production \
  --version v1.2.0 \
  --strategy rolling
```

#### 2. Execute Rolling Deployment

```bash
# Apply rolling deployment configuration
kubectl apply -f k8s/rolling-deployment-config.yaml -n parts-finder-production

# Or update image directly
kubectl set image deployment/parts-finder-api \
  api=parts-finder-api:v1.2.0 \
  -n parts-finder-production

# Monitor rollout
kubectl rollout status deployment/parts-finder-api -n parts-finder-production
```

#### 3. Monitor Rolling Update

```bash
# Watch rollout progress
watch -n 10 'kubectl rollout status deployment/parts-finder-api -n parts-finder-production'

# Check pod replacement
watch -n 5 'kubectl get pods -n parts-finder-production -l app=parts-finder-api'

# Monitor events
kubectl get events -n parts-finder-production --sort-by='.lastTimestamp'
```

### Rolling Deployment Rollback

```bash
# Rollback to previous version
./scripts/rollback.sh \
  --deployment parts-finder-api \
  --strategy rolling \
  --namespace parts-finder-production
```

## Rollback Procedures

### Automatic Rollback

Most deployment scripts include automatic rollback functionality that triggers based on health check failures.

### Manual Rollback

#### Blue-Green Rollback

```bash
# Switch back to blue environment
./scripts/rollback.sh \
  --strategy blue-green \
  --namespace parts-finder-production
```

#### Canary Rollback

```bash
# Immediate canary rollback
./scripts/canary-rollback.sh --namespace parts-finder-production
```

#### Rolling Deployment Rollback

```bash
# Rollback to previous revision
./scripts/rollback.sh \
  --deployment parts-finder-api \
  --strategy rolling \
  --namespace parts-finder-production

# Or rollback to specific revision
./scripts/rollback.sh \
  --deployment parts-finder-api \
  --strategy rolling \
  --revision 2 \
  --namespace parts-finder-production
```

### Database Rollback

For database-related rollbacks:

```bash
# Rollback database migrations
./scripts/rollback-db.sh \
  --migration-version v1.1.0 \
  --namespace parts-finder-production

# Or restore from backup
./scripts/rollback-db.sh \
  --backup-timestamp 2024-01-15T10:30:00Z \
  --namespace parts-finder-production
```

## Manual Deployment

### When CI/CD Fails

If automated deployment pipelines fail, follow these manual procedures:

#### 1. Assess Situation

```bash
# Check current deployment status
kubectl get deployments -n parts-finder-production -l app=parts-finder-api

# Review recent events
kubectl get events -n parts-finder-production --sort-by='.lastTimestamp' -l app=parts-finder-api
```

#### 2. Emergency Rollback (if needed)

```bash
# Quick rollback to last known good state
kubectl rollout undo deployment/parts-finder-api -n parts-finder-production

# Verify rollback
kubectl rollout status deployment/parts-finder-api -n parts-finder-production
```

#### 3. Manual Image Update

```bash
# Update deployment image
kubectl set image deployment/parts-finder-api \
  api=parts-finder-api:v1.2.0 \
  -n parts-finder-production

# Monitor progress
kubectl rollout status deployment/parts-finder-api -n parts-finder-production
```

## Troubleshooting

### Common Issues

#### 1. Deployment Hangs

**Symptoms:** Deployment stuck in Progressing state

**Solutions:**
```bash
# Check deployment conditions
kubectl describe deployment parts-finder-api -n parts-finder-production

# Check pod events
kubectl describe pods -n parts-finder-production -l app=parts-finder-api

# Check resource constraints
kubectl describe nodes

# Force restart if needed
kubectl rollout restart deployment/parts-finder-api -n parts-finder-production
```

#### 2. Health Check Failures

**Symptoms:** Pods start but health checks fail

**Solutions:**
```bash
# Check application logs
kubectl logs -n parts-finder-production -l app=parts-finder-api --tail=100

# Test health endpoint manually
kubectl exec -it <pod-name> -n parts-finder-production -- curl http://localhost:3000/health

# Check dependencies (database, Redis)
kubectl exec -it <pod-name> -n parts-finder-production -- psql -h postgres -U postgres -d parts_finder -c "SELECT 1"
```

#### 3. Service Discovery Issues

**Symptoms:** Service endpoints not updating

**Solutions:**
```bash
# Check service endpoints
kubectl get endpoints parts-finder-api-service -n parts-finder-production

# Verify pod labels match service selector
kubectl describe service parts-finder-api-service -n parts-finder-production
kubectl describe pods -n parts-finder-production -l app=parts-finder-api
```

#### 4. Resource Constraints

**Symptoms:** Pods failing to schedule or restarting

**Solutions:**
```bash
# Check node resources
kubectl describe nodes

# Check pod resource requests/limits
kubectl describe pods -n parts-finder-production -l app=parts-finder-api

# Scale down if needed
kubectl scale deployment parts-finder-api --replicas=3 -n parts-finder-production
```

### Debug Commands

```bash
# Comprehensive health check
./scripts/health-check.sh --namespace parts-finder-production

# Get detailed pod information
kubectl get pods -n parts-finder-production -l app=parts-finder-api -o wide

# Check deployment history
kubectl rollout history deployment/parts-finder-api -n parts-finder-production

# View specific revision details
kubectl rollout history deployment/parts-finder-api -n parts-finder-production --revision=2

# Check service mesh traffic (if Istio is installed)
istioctl proxy-status -n parts-finder-production

# Get all resources in namespace
kubectl get all -n parts-finder-production -l app=parts-finder-api
```

## Post-Deployment Verification

### Automated Verification

```bash
# Run post-deployment validation
./scripts/validate-deployment-post.sh --namespace parts-finder-production

# Execute smoke tests
npm run test:smoke -- --api-endpoint https://api.parts-finder.com
```

### Manual Verification Steps

#### 1. Application Health

```bash
# Test health endpoint
curl https://api.parts-finder.com/health

# Test API functionality
curl https://api.parts-finder.com/api/parts
```

#### 2. Database Connectivity

```bash
# Check database health
kubectl exec -it <pod-name> -n parts-finder-production -- \
  psql -h postgres -U postgres -d parts_finder -c "SELECT version();"
```

#### 3. Cache Functionality

```bash
# Test Redis connectivity
kubectl exec -it <pod-name> -n parts-finder-production -- \
  redis-cli -h redis ping
```

#### 4. Monitoring and Metrics

```bash
# Check Prometheus metrics
kubectl port-forward svc/prometheus 9090:9090 -n monitoring
# Visit http://localhost:9090 and verify metrics are being collected

# Check AlertManager alerts
kubectl port-forward svc/alertmanager 9093:9093 -n monitoring
# Visit http://localhost:9093 to verify no critical alerts
```

### Performance Verification

```bash
# Run load test
kubectl run load-test --image=loadimpact/k6:latest --rm -it --rm \
  --env K6_OUT=json=loadtest-results.json \
  --env K6_RUN_ID=test-$(date +%s) \
  -- -o json < tests/load/basic-load-test.js

# Monitor response times during load test
kubectl logs -f -n parts-finder-production -l app=parts-finder-api --tail=1000
```

### Post-Deployment Documentation

After successful deployment:

1. Update deployment records
2. Document any issues encountered
3. Update runbooks if procedures changed
4. Notify stakeholders
5. Archive deployment artifacts

```bash
# Generate final deployment report
./scripts/generate-deployment-report.sh \
  --deployment parts-finder-api \
  --namespace parts-finder-production \
  --version v1.2.0 \
  --strategy blue-green \
  --duration 450 \
  --status success

# Run post-deployment hook
./hooks/post-deployment.sh \
  --environment production \
  --version v1.2.0 \
  --strategy blue-green \
  --status success \
  --duration 450
```

## Emergency Contacts

For critical deployment issues:

- **DevOps Team:** #devops-team on Slack
- **On-Call Engineer:** Check PagerDuty schedule
- **Platform Team:** #platform-team on Slack

## Additional Resources

- [Deployment Incident Runbook](deployment-incident-runbook.md)
- [Monitoring Dashboard](../monitoring/deployment-dashboard.json)
- [Alert Rules](../monitoring/deployment-alerts.yaml)
- [GitHub Actions Workflows](../.github/workflows/)

---

*Last updated: $(date)*
*Version: 1.0*