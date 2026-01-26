# Runbook: API Gateway Failures

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving API gateway failures at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- API gateway returning 5xx errors > 25% for 5 minutes
- API gateway completely unreachable for 2 minutes
- All API endpoints returning errors
- Health endpoint returning non-200 status

**Warning Alerts (P1/P2):**
- API gateway returning 5xx errors > 10% for 10 minutes
- Elevated latency (p95 > 2x baseline)
- Rate limiting blocking legitimate traffic
- Gateway error rate increasing trend

### Manual Detection Indicators

- Customers unable to access API
- Frontend showing connection errors
- Internal monitoring dashboards showing errors
- Status page showing API degradation
- Support ticket spike

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check health endpoints:**
```bash
# Primary health endpoint
curl -f https://api.partsfinder.com/health

# Detailed health check
curl -f https://api.partsfinder.com/health/detailed

# Check response time
curl -w "@curl-format.txt" -o /dev/null -s https://api.partsfinder.com/health
```

**Expected Results:**
- Status code: 200
- Response time: < 100ms
- Healthy: true

### Step 2: Determine Scope

**Check which endpoints are affected:**
```bash
# Test critical endpoints
for endpoint in "/health" "/v1/parts" "/v1/customers" "/v1/orders" "/v1/search"; do
  echo "Testing: $endpoint"
  curl -s -w "Status: %{http_code}\nTime: %{time_total}s\n" https://api.partsfinder.com$endpoint
  echo "---"
done
```

**Check by HTTP method:**
```bash
# Test different methods
curl -X GET https://api.partsfinder.com/v1/parts -w "GET: %{http_code}\n"
curl -X POST https://api.partsfinder.com/v1/orders -w "POST: %{http_code}\n"
```

**Check error rates in monitoring:**
```bash
# Query Prometheus for error rates
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total{status=~"5.."}[5m])) by (endpoint)' \
  --data-urlencode 'time='"$(date +%s)"
```

### Step 3: Check Gateway Status

**Kubernetes pod status:**
```bash
# Check all gateway pods
kubectl get pods -l app=api-gateway -n production

# Check pod logs
kubectl logs -l app=api-gateway -n production --tail=100 --since=5m

# Check pod events
kubectl get events --sort-by='.lastTimestamp' -n production | grep api-gateway
```

**Resource usage:**
```bash
# Check resource limits and usage
kubectl top pods -l app=api-gateway -n production
kubectl describe pod <gateway-pod-name> -n production | grep -A 5 "Limits\|Requests"
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
API Gateway Issues
    │
    ├─ All endpoints failing?
    │   ├─ YES → Check infrastructure (load balancer, network)
    │   └─ NO → Check specific endpoints
    │
    ├─ 5xx errors?
    │   ├─ YES → Check upstream services (application, database)
    │   └─ NO → Check 4xx errors (client issues, rate limiting)
    │
    ├─ High latency?
    │   ├─ YES → Check resource usage, upstream latency
    │   └─ NO → Check error rates
    │
    └─ Gateway pods down?
        ├─ YES → Check Kubernetes cluster health
        └─ NO → Check application logs
```

### Common Scenarios

#### Scenario 1: Gateway Pods Down or Crashing

**Symptoms:**
- Gateway pods not running
- Pods in CrashLoopBackOff
- Pods repeatedly restarting

**Diagnosis:**
```bash
# Check pod status
kubectl get pods -l app=api-gateway -n production

# Check recent deployments
kubectl rollout history deployment/api-gateway -n production

# Check pod logs for crash reasons
kubectl logs -l app=api-gateway -n production --previous --tail=200
```

**Common Causes:**
- Invalid configuration deployment
- Resource exhaustion (OOMKilled)
- Dependency unavailable (database, cache)
- Certificate issues
- Syntax errors in configuration

#### Scenario 2: 5xx Errors (Upstream Issues)

**Symptoms:**
- Gateway returning 502, 503, 504 errors
- Some endpoints failing, others working
- Error rate correlated with specific upstream services

**Diagnosis:**
```bash
# Check which error codes are most common
kubectl logs -l app=api-gateway -n production --since=15m | \
  jq -r '.status' | sort | uniq -c | sort -rn

# Check upstream service health
kubectl get pods -l app=api -n production
kubectl get pods -l app=web -n production

# Check upstream service logs
kubectl logs -l app=api -n production --since=15m | grep ERROR
```

**Common Causes:**
- Application servers overloaded
- Database connection issues
- Upstream service down
- Circuit breakers triggering
- Timeout settings too aggressive

#### Scenario 3: 4xx Errors (Client/Rate Limiting)

**Symptoms:**
- 429 (Too Many Requests) errors
- 401 (Unauthorized) errors
- 400 (Bad Request) errors
- Error rate increases with traffic

**Diagnosis:**
```bash
# Check rate limiting metrics
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total{status="429"}[5m]))'

# Check authentication service
curl -f https://api.partsfinder.com/auth/health

# Check recent configuration changes
kubectl rollout history deployment/api-gateway -n production
```

**Common Causes:**
- Rate limiting too aggressive
- Authentication service issues
- Invalid client requests
- API version changes
- API key issues

#### Scenario 4: High Latency

**Symptoms:**
- p95 latency > 2x baseline
- Slow responses on all endpoints
- Timeout errors increasing

**Diagnosis:**
```bash
# Check latency metrics
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))'

# Check upstream service latency
kubectl top pods -l app=api -n production
kubectl top pods -l app=api-gateway -n production

# Check database latency
kubectl exec -it postgres-primary -- psql -c "
  SELECT query, mean_exec_time
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 10;
"
```

**Common Causes:**
- Upstream service latency
- Database queries slow
- Network issues
- Insufficient resources
- Throttling by downstream services

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Gateway Pods Are Down

**Option 1: Restart Pods**
```bash
# Restart all gateway pods
kubectl rollout restart deployment/api-gateway -n production

# Monitor rollout status
kubectl rollout status deployment/api-gateway -n production

# Check pod status
kubectl get pods -l app=api-gateway -n production
```

**Option 2: Rollback Last Deployment**
```bash
# View rollout history
kubectl rollout history deployment/api-gateway -n production

# Rollback to previous version
kubectl rollout undo deployment/api-gateway -n production

# Monitor rollback
kubectl rollout status deployment/api-gateway -n production

# Verify health
kubectl get pods -l app=api-gateway -n production
curl -f https://api.partsfinder.com/health
```

**Option 3: Scale Up Gateway**
```bash
# Increase replica count
kubectl scale deployment/api-gateway --replicas=10 -n production

# Check status
kubectl get pods -l app=api-gateway -n production
kubectl top pods -l app=api-gateway -n production
```

#### If 5xx Errors (Upstream Issues)

**Option 1: Scale Up Upstream Services**
```bash
# Scale up application servers
kubectl scale deployment api --replicas=20 -n production
kubectl scale deployment web --replicas=10 -n production

# Monitor
kubectl get pods -n production
kubectl top pods -n production
```

**Option 2: Enable Circuit Breaker (if not already)**
```bash
# Update gateway configuration to enable circuit breakers
# This should be pre-configured, but verify:
kubectl get configmap api-gateway-config -n production -o yaml | grep circuitBreaker
```

**Option 3: Adjust Timeout Settings**
```bash
# Increase timeout values temporarily
# Update ConfigMap with higher timeout values
kubectl patch configmap api-gateway-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/timeout", "value": "30s"}]'

# Restart gateway to apply
kubectl rollout restart deployment/api-gateway -n production
```

#### If 4xx Errors (Rate Limiting)

**Option 1: Increase Rate Limits**
```bash
# Update rate limit configuration
kubectl patch configmap api-gateway-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/rateLimit", "value": "1000"}]'

# Restart gateway
kubectl rollout restart deployment/api-gateway -n production
```

**Option 2: Disable Rate Limiting Temporarily**
```bash
# ⚠️ USE WITH CAUTION - may allow abuse
kubectl patch configmap api-gateway-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/rateLimitEnabled", "value": "false"}]'

# Restart gateway
kubectl rollout restart deployment/api-gateway -n production
```

#### If High Latency

**Option 1: Scale Up Gateway and Upstream**
```bash
# Scale both gateway and upstream services
kubectl scale deployment api-gateway --replicas=15 -n production
kubectl scale deployment api --replicas=25 -n production

# Monitor
kubectl top pods -n production
```

**Option 2: Enable Caching**
```bash
# Verify caching is enabled
kubectl get configmap api-gateway-config -n production -o yaml | grep cache

# Enable response caching if not enabled
kubectl patch configmap api-gateway-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/cacheEnabled", "value": "true"}]'

# Restart gateway
kubectl rollout restart deployment/api-gateway -n production
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why the failure occurred
   - Document findings in RCA
   - Review monitoring thresholds

2. **System Improvements:**
   - Add missing monitoring
   - Implement health checks
   - Optimize resource allocation
   - Update configuration

3. **Preventive Measures:**
   - Implement auto-scaling
   - Add redundancy
   - Improve circuit breakers
   - Update runbooks

4. **Documentation:**
   - Update this runbook with lessons learned
   - Document any new procedures
   - Share knowledge with team

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Gateway Health**
```bash
# Check all health endpoints
curl -f https://api.partsfinder.com/health
curl -f https://api.partsfinder.com/health/detailed

# Check all critical endpoints
for endpoint in "/health" "/v1/parts" "/v1/customers" "/v1/orders"; do
  echo "Testing: $endpoint"
  curl -s -w "Status: %{http_code}\n" https://api.partsfinder.com$endpoint
done
```

**Step 2: Verify Error Rates**
```bash
# Check current error rates
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total{status=~"5.."}[5m]))'

# Error rate should be < 1%
```

**Step 3: Verify Latency**
```bash
# Check p95 latency
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))'

# Latency should be < baseline * 1.5
```

**Step 4: Verify Resource Usage**
```bash
# Check resource usage
kubectl top pods -l app=api-gateway -n production
kubectl top pods -l app=api -n production

# Usage should be < 80%
```

**Step 5: Verify Customer Traffic**
```bash
# Check traffic is flowing
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total[5m]))'

# Traffic should be at normal levels
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Complete outage affecting all customers
- No clear path to resolution
- Multiple services affected

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Page Engineering Lead (after 1 hour)
4. VP Engineering (after 2 hours for P1)

---

## Related Information

**Related Runbooks:**
- [Database Connection Pool Exhaustion](./02-database-connection-pool-exhaustion.md)
- [Application Server Failures](./03-application-server-failures.md)
- [High Latency and Performance Issues](./09-performance-degradation.md)

**Useful Commands:**
```bash
# Gateway logs in real-time
kubectl logs -l app=api-gateway -n production -f

# Gateway metrics
kubectl top pod -l app=api-gateway -n production

# Gateway events
kubectl get events --sort-by='.lastTimestamp' -n production | grep api-gateway

# Test gateway from external
curl -v https://api.partsfinder.com/health
```

**Monitoring Dashboards:**
- API Gateway Overview
- API Error Rates
- API Latency
- Gateway Resource Usage

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** John Developer (Platform Lead)
**Next Review Date:** 2024-04-15
