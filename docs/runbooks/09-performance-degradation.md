# Runbook: Performance Degradation

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving performance degradation issues across the Parts Business Finder platform.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- p95 latency > 5x baseline for 10 minutes
- Error rate > 25% for 10 minutes
- Throughput drop > 50% for 10 minutes

**Warning Alerts (P1/P2):**
- p95 latency > 2x baseline for 15 minutes
- Error rate > 10% for 15 minutes
- Throughput drop > 25% for 15 minutes
- Memory usage > 90% on critical services

### Manual Detection Indicators
- Slow page loads
- Customer complaints about slowness
- Dashboard showing degraded performance
- Timeout errors in logs
- Support ticket spike

---

## Initial Assessment (5 minutes)

### Step 1: Confirm Performance Issue

**Check overall system health:**
```bash
# Check system-wide latency
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))'

# Check error rate
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query='sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))'

# Check throughput
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total[5m]))'
```

**Expected Results:**
- p95 latency: < 2x baseline
- Error rate: < 1%
- Throughput: Normal levels

### Step 2: Identify Affected Services

**Check which services are slow:**
```bash
# Check latency by service
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{service=~"api|web"}[5m])) by (service, le))'

# Check error rate by service
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total{status=~"5.."}[5m])) by (service)'

# Check resource usage by service
kubectl top pods -n production | sort -k3 -rn
```

### Step 3: Compare to Baseline

**Check current vs baseline metrics:**
```bash
# Get current metrics
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))'

# Get same time yesterday (baseline)
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m] offset 24h)) by (le))'
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Performance Degradation
    │
    ├─ System-wide issue?
    │   ├─ YES → Check shared infrastructure
    │   └─ NO → Check specific service
    │
    ├─ High latency?
    │   ├─ YES → Identify slow components
    │   └─ NO → Check error rate
    │
    ├─ High error rate?
    │   ├─ YES → Check error sources
    │   └─ NO → Check throughput
    │
    ├─ Low throughput?
    │   ├─ YES → Check scaling and capacity
    │   └─ NO → Check network
    │
    └─ Resource exhaustion?
        ├─ YES → Scale or optimize
        └─ NO → Check dependencies
```

### Common Scenarios

#### Scenario 1: Database Performance Issues

**Symptoms:**
- Database queries slow
- Database CPU high
- Database connection pool exhaustion

**Diagnosis:**
```bash
# Check database query performance
kubectl exec -it postgres-primary -- psql -c "
  SELECT query, mean_exec_time, calls
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 10;
"

# Check database CPU
kubectl top pod -l app=postgres-primary -n production

# Check database connections
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"
```

#### Scenario 2: Application Performance Issues

**Symptoms:**
- Application processing slow
- High memory usage
- Garbage collection pauses

**Diagnosis:**
```bash
# Check application CPU and memory
kubectl top pods -l app=api -n production

# Check application logs for slow requests
kubectl logs -l app=api -n production --since=15m | \
  jq -r 'select(.duration_ms > 1000) | .duration_ms, .endpoint' | \
  sort -rn | head -20

# Check for GC pauses (Java) or similar
kubectl logs -l app=api -n production --since=30m | grep -i "gc\|pause"
```

#### Scenario 3: Network Issues

**Symptoms:**
- Inter-service latency high
- Network errors
- Connection timeouts

**Diagnosis:**
```bash
# Test network latency between services
kubectl exec -it <api-pod> -n production -- \
  ping -c 10 postgres-primary.production.svc.cluster.local

# Check DNS resolution time
time kubectl exec -it <api-pod> -n production -- \
  nslookup postgres-primary.production.svc.cluster.local

# Check network policies
kubectl get networkpolicies -n production
```

#### Scenario 4: Third-Party Dependency Issues

**Symptoms:**
- External API calls slow
- Third-party service degraded
- Integration errors

**Diagnosis:**
```bash
# Test external API calls
curl -w "\nTime: %{time_total}s\n" \
  https://crm-ultra.example.com/api/health

# Check logs for external API calls
kubectl logs -l app=api -n production --since=15m | \
  jq -r 'select(.external == true) | .duration_ms, .service' | \
  sort -rn

# Check third-party status pages
curl https://status.crm-ultra.com/api/v2/status.json
```

#### Scenario 5: Resource Exhaustion

**Symptoms:**
- High CPU usage
- High memory usage
- OOM kills
- Throttling

**Diagnosis:**
```bash
# Check all resource usage
kubectl top pods -n production

# Check for OOM kills
kubectl get events --sort-by='.lastTimestamp' -n production | grep OOMKilled

# Check node resources
kubectl top nodes

# Check resource limits
kubectl describe pod <pod-name> -n production | grep -A 5 "Limits\|Requests"
```

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Database Performance Issue

**Option 1: Scale Up Database**
```bash
# Increase database resources
kubectl patch statefulset postgres-primary -n production -p '{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "postgres",
          "resources": {
            "limits": {"cpu": "8", "memory": "32Gi"},
            "requests": {"cpu": "4", "memory": "16Gi"}
          }
        }]
      }
    }
  }
}'

# Monitor
kubectl rollout status statefulset/postgres-primary -n production
```

**Option 2: Enable Read Replicas**
```bash
# Check if read replicas exist
kubectl get pods -l app=postgres-replica -n production

# Configure application to read from replicas
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/readReplicaEnabled", "value": "true"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 3: Add Caching**
```bash
# Enable query result caching
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/queryCacheEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/queryCacheTTL", "value": "300"}]

# Restart application
kubectl rollout restart deployment/api -n production
```

#### If Application Performance Issue

**Option 1: Scale Up Application**
```bash
# Scale up application replicas
kubectl scale deployment api --replicas=20 -n production
kubectl scale deployment web --replicas=10 -n production

# Monitor
kubectl get pods -n production | grep -E "api|web"
```

**Option 2: Increase Application Resources**
```bash
# Update application resource limits
kubectl set resources deployment api \
  --limits=cpu=4000m,memory=8Gi \
  --requests=cpu=2000m,memory=4Gi \
  -n production

# This will cause rolling restart
kubectl rollout status deployment/api -n production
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

#### If Network Issues

**Option 1: Reduce Network Calls**
```bash
# Enable request batching
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/batchRequestsEnabled", "value": "true"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 2: Add Network Policies Optimization**
```bash
# Review and optimize network policies
kubectl get networkpolicies -n production -o yaml

# Remove unnecessary restrictions
# (Careful: don't remove security policies)
```

#### If Third-Party Dependency Issues

**Option 1: Enable Circuit Breakers**
```bash
# Enable circuit breakers for external calls
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/circuitBreakerEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/circuitBreakerTimeout", "value": "5"}]

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 2: Implement Request Timeout**
```bash
# Update timeout settings
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/externalAPITimeout", "value": "10"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 3: Cache External API Responses**
```bash
# Enable external API caching
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/externalAPICacheEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/externalAPICacheTTL", "value": "600"}]

# Restart application
kubectl rollout restart deployment/api -n production
```

#### If Resource Exhaustion

**Option 1: Scale Up Affected Services**
```bash
# Scale up services hitting resource limits
kubectl scale deployment api --replicas=30 -n production
kubectl scale deployment web --replicas=15 -n production

# Monitor
kubectl top pods -n production
```

**Option 2: Increase Resource Limits**
```bash
# Update resource limits for all deployments
for deployment in api web worker scheduler; do
  kubectl set resources deployment $deployment \
    --limits=cpu=4000m,memory=8Gi \
    --requests=cpu=2000m,memory=4Gi \
    -n production
done
```

**Option 3: Kill Resource-Intensive Processes**
```bash
# Identify resource-intensive pods
kubectl top pods -n production | sort -k3 -rn | head -10

# If specific pod causing issue, restart it
kubectl delete pod <pod-name> -n production
```

### Performance Tuning Strategies

#### Database Tuning

```bash
# Optimize PostgreSQL settings
kubectl exec -it postgres-primary -- psql -c "
  ALTER SYSTEM SET shared_buffers = '4GB';
  ALTER SYSTEM SET effective_cache_size = '12GB';
  ALTER SYSTEM SET work_mem = '64MB';
  ALTER SYSTEM SET maintenance_work_mem = '1GB';
  ALTER SYSTEM SET random_page_cost = 1.1;
  ALTER SYSTEM SET effective_io_concurrency = 200;
"

# Reload configuration
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"

# Update statistics
kubectl exec -it postgres-primary -- psql -c "ANALYZE VERBOSE;"
```

#### Application Tuning

```bash
# Update application configuration for performance
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/workerThreads", "value": "50"}' \
  -p=[{"op": "replace", "path": "/data/connectionPoolSize", "value": "50"}] \
  -p=[{"op": "replace", "path": "/data/enableG1GC", "value": "true"}]

# Restart application
kubectl rollout restart deployment/api -n production
```

#### Cache Tuning

```bash
# Optimize Redis settings
kubectl exec -it redis-master -- redis-cli CONFIG SET maxmemory 4gb
kubectl exec -it redis-master -- redis-cli CONFIG SET maxmemory-policy allkeys-lru
kubectl exec -it redis-master -- redis-cli CONFIG SET timeout 300

# Check cache hit ratio
kubectl exec -it redis-master -- redis-cli INFO stats | grep keyspace
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why performance degraded
   - Document findings in RCA
   - Review capacity planning

2. **System Improvements:**
   - Add performance monitoring
   - Implement auto-scaling
   - Add performance alerts
   - Optimize queries and code

3. **Infrastructure Improvements:**
   - Add capacity headroom
   - Implement load balancing optimization
   - Add CDN for static assets
   - Implement request queuing

4. **Process Improvements:**
   - Regular performance testing
   - Capacity planning reviews
   - Load testing before deployments
   - Performance budgets in CI/CD

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Latency**
```bash
# Check p95 latency
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))'

# Latency should return to baseline
```

**Step 2: Verify Error Rate**
```bash
# Check error rate
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))'

# Error rate should be < 1%
```

**Step 3: Verify Throughput**
```bash
# Check throughput
curl -G 'http://prometheus:9090/api/v1/query' \
  --data-urlencode 'query=sum(rate(http_requests_total[5m]))'

# Throughput should be at normal levels
```

**Step 4: Verify Resource Usage**
```bash
# Check resource usage
kubectl top pods -n production

# Usage should be < 80% of limits
```

**Step 5: Verify Customer Experience**
```bash
# Test critical endpoints
time curl -f https://api.partsfinder.com/health
time curl -f https://api.partsfinder.com/v1/parts

# Response times should be normal
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 30 minutes
- Performance continues to degrade
- Customer impact significant
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Page Engineering Lead (after 1 hour)

---

## Related Information

**Related Runbooks:**
- [Database Performance Issues](./08-database-performance-issues.md)
- [Application Server Failures](./03-application-server-failures.md)
- [Cache System Failures](./05-cache-system-failures.md)

**Useful Commands:**
```bash
# Real-time latency monitoring
watch -n 5 'curl -s -G "http://prometheus:9090/api/v1/query" \
  --data-urlencode "query=histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))" | jq .data.result[0].value[1]'

# Monitor resource usage
watch -n 5 'kubectl top pods -n production | sort -k3 -rn'

# Check error rate
kubectl logs -l app=api -n production --since=5m | jq -r '.status' | sort | uniq -c
```

**Monitoring Dashboards:**
- System Overview
- Performance Metrics
- Resource Usage
- Error Analysis

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Michael Thompson (API Team Lead)
**Next Review Date:** 2024-04-15
