# Runbook: Application Server Failures

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving application server failures at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Application pods not running or CrashLoopBackOff
- Application error rate > 25% for 5 minutes
- All application replicas down
- Health endpoint failing for all pods

**Warning Alerts (P1/P2):**
- Application error rate > 10% for 10 minutes
- Pods restarting repeatedly
- High CPU/memory usage on app pods
- Increasing pod restart rate

### Manual Detection Indicators

- Customers unable to use application features
- Frontend showing API errors
- Application logs showing errors
- Support tickets about application issues
- Monitoring dashboards showing degradation

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check application health:**
```bash
# Check pod status
kubectl get pods -l app=api -n production

# Check pod health
kubectl get pods -l app=api -n production -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.phase}{"\t"}{.status.containerStatuses[0].ready}{"\n"}{end}'

# Check recent events
kubectl get events --sort-by='.lastTimestamp' -n production | grep -E "api|application"
```

**Check application logs:**
```bash
# Recent errors
kubectl logs -l app=api -n production --tail=100 --since=5m | grep -i error

# Check for exceptions
kubectl logs -l app=api -n production --since=15m | grep -iE "exception|fatal|error"

# Check crash logs for restarted pods
kubectl logs -l app=api -n production --previous --tail=200
```

### Step 2: Determine Scope

**Check which services are affected:**
```bash
# Test health endpoints for each service
for service in "api" "web" "worker" "scheduler"; do
  echo "Checking $service"
  kubectl get pods -l app=$service -n production
  echo "---"
done

# Check deployments
kubectl get deployments -n production

# Check statefulsets
kubectl get statefulsets -n production
```

**Check resource usage:**
```bash
# Check pod resource usage
kubectl top pods -l app=api -n production

# Check node resources
kubectl top nodes

# Check resource limits
kubectl describe deployment api -n production | grep -A 10 "Limits\|Requests"
```

### Step 3: Check Recent Changes

**Check recent deployments:**
```bash
# Check rollout history
kubectl rollout history deployment/api -n production

# Check recent pods
kubectl get pods -l app=api -n production --sort-by='.metadata.creationTimestamp'

# Check recent git commits
git log --since="2 hours ago" --pretty=format:"%h %ad %s" --date=iso
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Application Server Failures
    │
    ├─ Pods not running?
    │   ├─ YES → Check why pods aren't starting
    │   └─ NO → Check application errors
    │
    ├─ Pods in CrashLoopBackOff?
    │   ├─ YES → Check crash logs and reason
    │   └─ NO → Check application logs
    │
    ├─ High error rate?
    │   ├─ YES → Check application code and dependencies
    │   └─ NO → Check performance issues
    │
    ├─ Resource exhaustion?
    │   ├─ YES → Scale up or optimize resources
    │   └─ NO → Check dependencies
    │
    └─ Configuration issue?
        ├─ YES → Update configuration
        └─ NO → Check infrastructure
```

### Common Scenarios

#### Scenario 1: Pods Not Starting

**Symptoms:**
- Pods stuck in Pending state
- ImagePullBackOff errors
- Insufficient resources
- Configuration errors

**Diagnosis:**
```bash
# Check pod status and conditions
kubectl describe pod <pod-name> -n production

# Check for common issues
kubectl get pods -l app=api -n production -o json | jq '.items[] | {name: .metadata.name, status: .status.phase, conditions: .status.conditions}'

# Check node resources
kubectl describe nodes | grep -A 5 "Allocated resources"

# Check scheduler events
kubectl get events --sort-by='.lastTimestamp' -n production | grep -E "Failed|Warning|Error"
```

**Common Causes:**
- Image not found or access denied
- Insufficient node resources
- Resource limits exceeded
- Persistent volume issues
- Configuration errors
- Network policies blocking

#### Scenario 2: Pods in CrashLoopBackOff

**Symptoms:**
- Pods repeatedly restarting
- CrashLoopBackOff status
- Application exits immediately

**Diagnosis:**
```bash
# Check previous container logs
kubectl logs <pod-name> -n production --previous

# Check pod status
kubectl describe pod <pod-name> -n production

# Check termination message
kubectl get pod <pod-name> -n production -o jsonpath='{.status.containerStatuses[0].lastState.terminated.message}'

# Check exit code
kubectl get pod <pod-name> -n production -o jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'
```

**Common Causes:**
- Application startup errors
- Missing environment variables
- Database connection failures
- Configuration errors
- Dependency unavailable
- Code bugs in startup logic

#### Scenario 3: High Error Rate

**Symptoms:**
- Application logging many errors
- 5xx responses increasing
- Exception stack traces in logs

**Diagnosis:**
```bash
# Check error logs
kubectl logs -l app=api -n production --since=15m | grep -i error | tail -50

# Check error rate by endpoint
kubectl logs -l app=api -n production --since=15m | \
  jq -r 'select(.level=="error") | .endpoint' | sort | uniq -c | sort -rn

# Check for common error patterns
kubectl logs -l app=api -n production --since=30m | grep -iE "timeout|connection|refused|denied" | tail -20

# Check dependency errors
kubectl logs -l app=api -n production --since=15m | grep -iE "database|redis|elasticsearch|rabbitmq"
```

**Common Causes:**
- Database connection issues
- Cache failures
- Third-party API failures
- Code bugs or regressions
- Memory issues
- Race conditions

#### Scenario 4: Resource Exhaustion

**Symptoms:**
- High CPU usage
- High memory usage
- OOMKilled events
- Throttling

**Diagnosis:**
```bash
# Check resource usage
kubectl top pods -l app=api -n production

# Check memory usage trends
kubectl exec -it <pod-name> -n production -- free -h

# Check CPU usage
kubectl exec -it <pod-name> -n production -- top -bn1 | head -20

# Check for OOM kills
kubectl get events --sort-by='.lastTimestamp' -n production | grep OOMKilled

# Check resource limits
kubectl describe deployment api -n production | grep -A 10 "Limits\|Requests"
```

**Common Causes:**
- Memory leaks
- Insufficient resource limits
- CPU-intensive operations
- Increased traffic load
- Inefficient code
- Large object allocations

#### Scenario 5: Dependency Failures

**Symptoms:**
- Application can't connect to dependencies
- Timeout errors
- Connection refused errors

**Diagnosis:**
```bash
# Check database connectivity
kubectl exec -it <pod-name> -n production -- nc -zv postgres-primary 5432

# Check cache connectivity
kubectl exec -it <pod-name> -n production -- nc -zv redis-master 6379

# Check service connectivity
kubectl exec -it <pod-name> -n production -- curl -f http://service-name/health

# Check DNS resolution
kubectl exec -it <pod-name> -n production -- nslookup postgres-primary.production.svc.cluster.local

# Check network policies
kubectl get networkpolicies -n production
```

**Common Causes:**
- Dependency services down
- Network issues
- DNS resolution failures
- Service discovery issues
- Network policies blocking
- Firewall rules

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Pods Not Starting

**Option 1: Check and Fix Image Issues**
```bash
# Verify image exists
docker pull <image-name>:<tag>

# Check image pull secrets
kubectl get secrets -n production | grep registry

# Test image locally
kubectl run test-pod --image=<image-name>:<tag> --restart=Never -n production
kubectl logs test-pod -n production
kubectl delete pod test-pod -n production
```

**Option 2: Add/Update Resources**
```bash
# Increase resource limits
kubectl set resources deployment api \
  --limits=cpu=2000m,memory=4Gi \
  --requests=cpu=1000m,memory=2Gi \
  -n production

# Check pod scheduling
kubectl describe pod <pod-name> -n production | grep -A 5 Events
```

**Option 3: Scale Down to Single Replica**
```bash
# Scale to one pod to isolate issue
kubectl scale deployment api --replicas=1 -n production

# Watch if it starts
kubectl get pods -l app=api -n production -w
```

#### If Pods in CrashLoopBackOff

**Option 1: Check and Fix Startup Errors**
```bash
# Check logs from previous container
kubectl logs <pod-name> -n production --previous

# Create debug pod to investigate
kubectl run debug-pod --image=<app-image> --restart=Never -it --rm -n production -- /bin/bash

# Inside pod, manually start application to see errors
/opt/app/start.sh
```

**Option 2: Rollback Last Deployment**
```bash
# Check rollout history
kubectl rollout history deployment/api -n production

# Rollback to previous version
kubectl rollout undo deployment/api -n production

# Monitor rollback
kubectl rollout status deployment/api -n production
```

**Option 3: Adjust Health Checks**
```bash
# Update health check configuration
kubectl patch deployment api -n production -p '{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "api",
          "livenessProbe": {
            "httpGet": {"path": "/health", "port": 8080},
            "initialDelaySeconds": 30,
            "periodSeconds": 10
          }
        }]
      }
    }
  }
}'
```

#### If High Error Rate

**Option 1: Scale Up Application**
```bash
# Increase replica count
kubectl scale deployment api --replicas=20 -n production

# Monitor new pods
kubectl get pods -l app=api -n production -w
```

**Option 2: Rollback Deployment**
```bash
# Rollback if recent deployment caused issues
kubectl rollout undo deployment/api -n production

# Monitor rollback
kubectl rollout status deployment/api -n production

# Verify health
curl -f https://api.partsfinder.com/health
```

**Option 3: Enable Feature Flags**
```bash
# Disable problematic feature if available
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/featureXEnabled", "value": "false"}]'

# Restart pods
kubectl rollout restart deployment/api -n production
```

#### If Resource Exhaustion

**Option 1: Scale Up Pods**
```bash
# Increase resource limits
kubectl set resources deployment api \
  --limits=cpu=4000m,memory=8Gi \
  --requests=cpu=2000m,memory=4Gi \
  -n production

# This will cause rolling restart
kubectl rollout status deployment/api -n production
```

**Option 2: Scale Out (More Replicas)**
```bash
# Add more replicas
kubectl scale deployment api --replicas=30 -n production

# Monitor
kubectl top pods -l app=api -n production
```

**Option 3: Enable Auto-scaling**
```bash
# Create or update HPA
kubectl autoscale deployment api \
  --cpu-percent=70 \
  --min=10 \
  --max=50 \
  -n production

# Check HPA status
kubectl get hpa -n production
```

#### If Dependency Failures

**Option 1: Restart Dependency Services**
```bash
# Restart database pods
kubectl rollout restart statefulset/postgres-primary -n production

# Restart cache
kubectl rollout restart statefulset/redis-master -n production

# Wait for services to be ready
kubectl get pods -n production
```

**Option 2: Configure Graceful Degradation**
```bash
# Enable fallback mode
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/fallbackMode", "value": "true"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 3: Configure Circuit Breakers**
```bash
# Update circuit breaker configuration
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/circuitBreakerEnabled", "value": "true"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why application servers failed
   - Document findings in RCA
   - Review code changes

2. **Code Improvements:**
   - Fix bugs or regressions
   - Add better error handling
   - Implement graceful degradation
   - Add circuit breakers

3. **Infrastructure Improvements:**
   - Optimize resource allocation
   - Implement auto-scaling
   - Add monitoring and alerting
   - Improve health checks

4. **Process Improvements:**
   - Improve deployment procedures
   - Add canary deployments
   - Implement feature flags
   - Update runbooks

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Pod Health**
```bash
# Check all pods are running
kubectl get pods -l app=api -n production

# Check pod readiness
kubectl get pods -l app=api -n production -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'

# Check recent events
kubectl get events --sort-by='.lastTimestamp' -n production | tail -20
```

**Step 2: Verify Application Health**
```bash
# Test health endpoints
curl -f https://api.partsfinder.com/health
curl -f https://api.partsfinder.com/health/detailed

# Test critical endpoints
curl -f https://api.partsfinder.com/v1/parts
curl -f https://api.partsfinder.com/v1/customers
```

**Step 3: Verify Error Rates**
```bash
# Check application logs
kubectl logs -l app=api -n production --since=5m | grep -i error

# Check error metrics
kubectl exec -it <pod-name> -n production -- curl localhost:8080/metrics | grep errors

# Error rate should be < 1%
```

**Step 4: Verify Resource Usage**
```bash
# Check resource usage
kubectl top pods -l app=api -n production

# Usage should be < 80% of limits
```

**Step 5: Verify Customer Traffic**
```bash
# Check request metrics
kubectl exec -it <pod-name> -n production -- curl localhost:8080/metrics | grep requests

# Traffic should be at normal levels
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Application continues to crash
- Data corruption suspected
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Page Engineering Lead (after 1 hour)

---

## Related Information

**Related Runbooks:**
- [API Gateway Failures](./01-api-gateway-failures.md)
- [Database Connection Pool Exhaustion](./02-database-connection-pool-exhaustion.md)
- [Cache System Failures](./05-cache-system-failures.md)

**Useful Commands:**
```bash
# Real-time log monitoring
kubectl logs -l app=api -n production -f

# Pod status monitoring
watch -n 5 'kubectl get pods -l app=api -n production'

# Resource monitoring
watch -n 5 'kubectl top pods -l app=api -n production'

# Event monitoring
kubectl get events -n production -w --sort-by='.lastTimestamp'
```

**Monitoring Dashboards:**
- Application Overview
- Error Rates
- Resource Usage
- Deployment Status

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Michael Thompson (API Team Lead)
**Next Review Date:** 2024-04-15
