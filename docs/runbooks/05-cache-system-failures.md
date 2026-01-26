# Runbook: Cache System Failures

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving cache system failures at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Redis cluster completely down for 5 minutes
- 100% of cache operations failing
- Memory usage > 95% causing OOM

**Warning Alerts (P1/P2):**
- Cache miss rate > 50% for 10 minutes
- Redis response latency > 100ms
- Cache connection errors > 10% for 10 minutes
- Memory usage > 85%

### Manual Detection Indicators

- Slow page loads
- Increased database load (due to cache misses)
- Application showing cache errors
- High response times
- Support tickets about performance

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check Redis cluster health:**
```bash
# Check Redis master status
kubectl exec -it redis-master -- redis-cli ping

# Check Redis replica status
kubectl exec -it redis-replica -- redis-cli ping

# Check cluster status
kubectl exec -it redis-master -- redis-cli cluster info

# Check all nodes
kubectl get pods -l app=redis -n production
```

**Expected Results:**
- PING response: PONG
- Cluster state: ok
- All pods running and ready

### Step 2: Check Cache Metrics

**Check cache performance:**
```bash
# Check memory usage
kubectl exec -it redis-master -- redis-cli INFO memory

# Check hit/miss ratio
kubectl exec -it redis-master -- redis-cli INFO stats | grep keyspace

# Check connection count
kubectl exec -it redis-master -- redis-cli INFO clients

# Check slow log
kubectl exec -it redis-master -- redis-cli SLOWLOG GET 10
```

### Step 3: Check Application Integration

**Check application cache errors:**
```bash
# Check application logs for cache errors
kubectl logs -l app=api -n production --since=15m | grep -i redis

# Check cache connection pool
kubectl exec -it deployment/api -n production -- curl localhost:8080/metrics | grep cache

# Test cache connectivity
kubectl exec -it <api-pod> -n production -- nc -zv redis-master 6379
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Cache System Failures
    │
    ├─ Redis cluster down?
    │   ├─ YES → Check pod and cluster status
    │   └─ NO → Check cache performance
    │
    ├─ High memory usage?
    │   ├─ YES → Check memory usage and eviction
    │   └─ NO → Check performance issues
    │
    ├─ High miss rate?
    │   ├─ YES → Check cache population and expiration
    │   └─ NO → Check connectivity
    │
    └─ Connectivity issues?
        ├─ YES → Check network and DNS
        └─ NO → Check application configuration
```

### Common Scenarios

#### Scenario 1: Redis Cluster Down

**Symptoms:**
- Redis pods not running
- PING command fails
- Cluster state: fail

**Diagnosis:**
```bash
# Check pod status
kubectl get pods -l app=redis -n production

# Check pod logs
kubectl logs -l app=redis -n production --tail=100

# Check pod events
kubectl get events --sort-by='.lastTimestamp' -n production | grep redis

# Check resource usage
kubectl top pods -l app=redis -n production
```

**Common Causes:**
- Pod crash (OOMKilled)
- Resource exhaustion
- Configuration errors
- Persistent volume issues
- Network issues

#### Scenario 2: High Memory Usage

**Symptoms:**
- Memory usage > 90%
- OOM kills
- Evictions occurring
- Slow responses

**Diagnosis:**
```bash
# Check memory usage
kubectl exec -it redis-master -- redis-cli INFO memory

# Check maxmemory setting
kubectl exec -it redis-master -- redis-cli CONFIG GET maxmemory

# Check memory by key
kubectl exec -it redis-master -- redis-cli --bigkeys

# Check eviction policy
kubectl exec -it redis-master -- redis-cli CONFIG GET maxmemory-policy

# Check eviction stats
kubectl exec -it redis-master -- redis-cli INFO stats | grep evicted
```

**Common Causes:**
- Too many keys cached
- Large objects cached
- No expiration set
- Memory leaks in application
- Inefficient caching strategy

#### Scenario 3: High Miss Rate

**Symptoms:**
- Cache miss rate > 50%
- Increased database load
- Slow responses
- Keys not being set

**Diagnosis:**
```bash
# Check hit/miss statistics
kubectl exec -it redis-master -- redis-cli INFO stats

# Check key expiration
kubectl exec -it redis-master -- redis-cli --scan --pattern "*"

# Check specific key
kubectl exec -it redis-master -- redis-cli GET "part:12345"

# Check application cache writes
kubectl logs -l app=api -n production --since=30m | grep -i "cache.*set"
```

**Common Causes:**
- Cache not being populated
- Keys expiring too quickly
- Application not using cache
- Cache key mismatch
- Cache configuration errors

#### Scenario 4: Connectivity Issues

**Symptoms:**
- Connection errors
- Timeout errors
- Intermittent failures

**Diagnosis:**
```bash
# Test connectivity from application
kubectl exec -it <api-pod> -n production -- nc -zv redis-master 6379

# Check DNS resolution
kubectl exec -it <api-pod> -n production -- nslookup redis-master.production.svc.cluster.local

# Check connection pool
kubectl exec -it <api-pod> -n production -- netstat -an | grep 6379

# Check network policies
kubectl get networkpolicies -n production
```

**Common Causes:**
- Network partition
- DNS issues
- Firewall rules
- Connection pool exhausted
- Connection not being released

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Redis Cluster Down

**Option 1: Restart Redis Pods**
```bash
# Restart Redis master
kubectl rollout restart statefulset/redis-master -n production

# Restart Redis replicas
kubectl rollout restart statefulset/redis-replica -n production

# Monitor startup
kubectl get pods -l app=redis -n production -w

# Verify connectivity
kubectl exec -it redis-master -- redis-cli ping
```

**Option 2: Scale Up Redis**
```bash
# Add more replicas
kubectl scale statefulset redis-replica --replicas=3 -n production

# Monitor
kubectl get pods -l app=redis -n production
```

**Option 3: Enable Application to Run Without Cache**
```bash
# Update application config to disable cache
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/cacheEnabled", "value": "false"}]'

# Restart application
kubectl rollout restart deployment/api -n production

# Monitor for errors
kubectl logs -l app=api -n production -f
```

#### If High Memory Usage

**Option 1: Increase Memory Limits**
```bash
# Update Redis memory limits
kubectl patch statefulset redis-master -n production -p '{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "redis",
          "resources": {
            "limits": {"memory": "8Gi"},
            "requests": {"memory": "4Gi"}
          }
        }]
      }
    }
  }
}'

# This will cause rolling restart
kubectl rollout status statefulset/redis-master -n production
```

**Option 2: Clear Cache**
```bash
# Flush all cache (WARNING: will clear all data)
kubectl exec -it redis-master -- redis-cli FLUSHALL

# Flush specific database
kubectl exec -it redis-master -- redis-cli FLUSHDB

# Or delete specific pattern
kubectl exec -it redis-master -- redis-cli --scan --pattern "part:*" | xargs redis-cli DEL
```

**Option 3: Change Eviction Policy**
```bash
# Set eviction policy to allkeys-lru
kubectl exec -it redis-master -- redis-cli CONFIG SET maxmemory-policy allkeys-lru

# Or set to volatile-lru (only evict keys with expiration)
kubectl exec -it redis-master -- redis-cli CONFIG SET maxmemory-policy volatile-lru

# Verify setting
kubectl exec -it redis-master -- redis-cli CONFIG GET maxmemory-policy
```

#### If High Miss Rate

**Option 1: Warm Up Cache**
```bash
# Trigger cache warming script
kubectl exec -it <api-pod> -n production -- python /app/scripts/warm_cache.py

# Or warm via API
curl -X POST 'https://api.partsfinder.com/admin/cache/warm' -H 'Authorization: Bearer <token>'

# Monitor hit rate
kubectl exec -it redis-master -- redis-cli INFO stats | grep keyspace
```

**Option 2: Increase Cache TTL**
```bash
# Update application config to increase TTL
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/cacheTTL", "value": "3600"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 3: Trigger Cache Rebuild**
```bash
# Trigger full cache rebuild
kubectl exec -it <api-pod> -n production -- python /app/scripts/rebuild_cache.py

# Monitor progress
kubectl exec -it redis-master -- redis-cli DBSIZE
```

#### If Connectivity Issues

**Option 1: Restart Application**
```bash
# Restart application to reconnect to cache
kubectl rollout restart deployment/api -n production

# Monitor logs
kubectl logs -l app=api -n production -f | grep -i redis
```

**Option 2: Check Network Policies**
```bash
# List network policies
kubectl get networkpolicies -n production

# If blocking, update policy
kubectl patch networkpolicy allow-redis -n production -p '{
  "spec": {
    "podSelector": {"matchLabels": {"app": "api"}},
    "policyTypes": ["Egress"],
    "egress": [{
      "to": [{"podSelector": {"matchLabels": {"app": "redis"}}}],
      "ports": [{"protocol": "TCP", "port": 6379}]
    }]
  }
}'
```

**Option 3: Increase Connection Pool Size**
```bash
# Update connection pool configuration
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/redisPoolSize", "value": "20"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why cache failed
   - Document findings in RCA
   - Review caching strategy

2. **System Improvements:**
   - Add cache monitoring
   - Implement cache warming
   - Add cache alerts
   - Optimize cache usage

3. **Infrastructure Improvements:**
   - Add Redis cluster redundancy
   - Implement Redis persistence
   - Add auto-scaling
   - Implement cache partitioning

4. **Application Improvements:**
   - Implement graceful degradation
   - Add circuit breakers for cache
   - Improve cache key design
   - Add cache expiration policies

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Redis Health**
```bash
# Check Redis status
kubectl exec -it redis-master -- redis-cli ping

# Check cluster info
kubectl exec -it redis-master -- redis-cli cluster info

# All should show healthy status
```

**Step 2: Verify Memory Usage**
```bash
# Check memory usage
kubectl exec -it redis-master -- redis-cli INFO memory

# Memory usage should be < 80%
```

**Step 3: Verify Cache Performance**
```bash
# Check hit rate
kubectl exec -it redis-master -- redis-cli INFO stats

# Check key count
kubectl exec -it redis-master -- redis-cli DBSIZE

# Hit rate should be > 70%
```

**Step 4: Verify Application Connectivity**
```bash
# Test from application
kubectl exec -it <api-pod> -n production -- nc -zv redis-master 6379

# Test cache operation
kubectl exec -it redis-master -- redis-cli SET test "value"
kubectl exec -it redis-master -- redis-cli GET test
```

**Step 5: Verify Application Performance**
```bash
# Test API response times
curl -w "@curl-format.txt" -o /dev/null -s https://api.partsfinder.com/v1/parts

# Response times should be normal
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Cache data lost permanently
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Page Engineering Lead (after 1 hour)

---

## Related Information

**Related Runbooks:**
- [Database Connection Pool Exhaustion](./02-database-connection-pool-exhaustion.md)
- [Application Server Failures](./03-application-server-failures.md)
- [Performance Degradation](./09-performance-degradation.md)

**Useful Commands:**
```bash
# Real-time Redis monitoring
watch -n 5 'kubectl exec -it redis-master -- redis-cli INFO memory'

# Monitor Redis logs
kubectl logs -l app=redis -n production -f

# Monitor application cache errors
kubectl logs -l app=api -n production -f | grep -i redis
```

**Monitoring Dashboards:**
- Redis Cluster Overview
- Cache Hit/Miss Rate
- Redis Memory Usage
- Cache Performance

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** David Kim (DevOps Engineer)
**Next Review Date:** 2024-04-15
