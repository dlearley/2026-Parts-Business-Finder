# Runbook: Database Connection Pool Exhaustion

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving database connection pool exhaustion issues at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Database connection pool usage > 90% for 5 minutes
- Application errors indicating "connection timeout" or "no connections available"
- Database connection errors > 25% for 5 minutes

**Warning Alerts (P1/P2):**
- Database connection pool usage > 75% for 10 minutes
- Increasing trend in connection usage
- Slow query execution related to connection waits

### Manual Detection Indicators

- Application logs showing connection errors
- Frontend showing database-related errors
- Slow page loads or timeouts
- Database monitoring showing high connection count
- Support tickets about slow performance

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check connection pool status:**
```bash
# Check active connections
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"

# Check connection states
kubectl exec -it postgres-primary -- psql -c "
  SELECT state, count(*)
  FROM pg_stat_activity
  GROUP BY state;
"

# Check waiting connections
kubectl exec -it postgres-primary -- psql -c "
  SELECT count(*)
  FROM pg_stat_activity
  WHERE wait_event_type = 'Lock';
"
```

**Expected Results:**
- Active connections: < max_connections * 80%
- Idle connections: Reasonable number
- Waiting connections: < 5% of total

### Step 2: Check Application Configuration

**Verify application connection pool settings:**
```bash
# Check API pod environment variables
kubectl exec -it deployment/api -n production -- env | grep -i db_pool

# Check connection pool configuration file
kubectl exec -it deployment/api -n production -- cat /app/config/database.yml | grep -A 5 pool

# Check current connections from application
kubectl exec -it postgres-primary -- psql -c "
  SELECT application_name, count(*)
  FROM pg_stat_activity
  WHERE application_name LIKE 'api%'
  GROUP BY application_name;
"
```

### Step 3: Identify Connection Leaks

**Check for long-running connections:**
```bash
# Check connections by duration
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    pid,
    usename,
    application_name,
    state,
    now() - query_start as duration,
    query
  FROM pg_stat_activity
  WHERE now() - query_start > interval '10 minutes'
  ORDER BY duration DESC
  LIMIT 20;
"

# Check for idle connections
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    count(*) as idle_count,
    application_name
  FROM pg_stat_activity
  WHERE state = 'idle' OR state = 'idle in transaction'
  GROUP BY application_name;
"
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Connection Pool Exhaustion
    │
    ├─ Connections at max limit?
    │   ├─ YES → Check what's holding connections
    │   └─ NO → Check connection leak or scaling issue
    │
    ├─ Long-running queries?
    │   ├─ YES → Kill or optimize queries
    │   └─ NO → Check application code
    │
    ├─ Idle in transaction connections?
    │   ├─ YES → Check transaction handling in app
    │   └─ NO → Check connection pool configuration
    │
    └─ Application scaling issue?
        ├─ YES → Scale database or adjust pool size
        └─ NO → Check for connection leaks
```

### Common Scenarios

#### Scenario 1: Long-Running Queries Holding Connections

**Symptoms:**
- Connections stuck in "active" state
- Queries running for long time
- Other connections waiting

**Diagnosis:**
```bash
# Find long-running queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    pid,
    now() - query_start as duration,
    usename,
    application_name,
    query
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '5 minutes'
  ORDER BY duration DESC;
"

# Check for locks
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    l.locktype,
    l.database,
    l.relation,
    l.page,
    l.tuple,
    l.virtualxid,
    l.transactionid,
    l.classid,
    l.objid,
    l.objsubid,
    l.virtualtransaction,
    l.pid,
    l.mode,
    l.granted,
    a.usename,
    a.query,
    a.query_start
  FROM pg_locks l
  LEFT JOIN pg_stat_activity a ON l.pid = a.pid
  WHERE NOT l.granted
  ORDER BY a.query_start;
"
```

**Common Causes:**
- Missing database indexes
- Inefficient queries
- Large transactions
- Missing WHERE clauses
- Unoptimized joins

#### Scenario 2: Connection Leaks

**Symptoms:**
- Increasing number of "idle" connections
- Connections not being released
- Pool exhaustion over time

**Diagnosis:**
```bash
# Check for idle connections
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    count(*) as idle_connections,
    application_name,
    min(now() - query_start) as min_idle_time,
    max(now() - query_start) as max_idle_time
  FROM pg_stat_activity
  WHERE state = 'idle' OR state = 'idle in transaction'
  GROUP BY application_name;
"

# Check application logs for connection errors
kubectl logs -l app=api -n production --since=30m | grep -i "connection\|pool"

# Check connection pool metrics
kubectl exec -it deployment/api -n production -- curl localhost:8080/metrics | grep pool
```

**Common Causes:**
- Application not closing connections
- Missing finally blocks in code
- Exception handling not releasing resources
- Connection pool not properly configured
- Background tasks not returning connections

#### Scenario 3: Insufficient Pool Size

**Symptoms:**
- Pool consistently at max capacity
- Requests waiting for connections
- Normal traffic level

**Diagnosis:**
```bash
# Check current pool configuration
kubectl exec -it deployment/api -n production -- cat /app/config/database.yml

# Check current connections
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"

# Check connection pool metrics
kubectl exec -it deployment/api -n production -- curl localhost:8080/metrics | grep db_pool

# Check application replicas vs connection pool size
kubectl get deployment api -n production
```

**Common Causes:**
- Pool size too small for application scale
- Multiple applications sharing same database
- Increased traffic not accounted for
- Connection pool not scaled with app replicas

#### Scenario 4: Database Resource Exhaustion

**Symptoms:**
- Slow query execution
- High CPU/memory usage
- Connections accumulating

**Diagnosis:**
```bash
# Check database resource usage
kubectl top pod -l app=postgres-primary -n production

# Check database statistics
kubectl exec -it postgres-primary -- psql -c "
  SELECT * FROM pg_stat_database WHERE datname = 'postgres';
"

# Check slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    query,
    mean_exec_time,
    calls,
    total_exec_time
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 10;
"

# Check cache hit ratio
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    sum(heap_blks_read) as heap_read,
    sum(heap_blks_hit) as heap_hit,
    sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read)) as ratio
  FROM pg_statio_user_tables;
"
```

**Common Causes:**
- Insufficient database resources
- Poor query performance
- High load on database
- Insufficient cache hit ratio

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Long-Running Queries

**Option 1: Terminate Long-Running Queries**
```bash
# Find and terminate long-running queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT pid, now() - query_start as duration, query
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '15 minutes';
"

# Terminate specific query (replace PID)
kubectl exec -it postgres-primary -- psql -c "SELECT pg_terminate_backend(PID);"

# Terminate all queries running > 15 minutes
kubectl exec -it postgres-primary -- psql -c "
  SELECT pg_terminate_backend(pid)
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '15 minutes';
"
```

**Option 2: Add Missing Indexes**
```bash
# Identify missing indexes
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    schemaname,
    tablename,
    attname,
    n_distinct,
    correlation
  FROM pg_stats
  WHERE schemaname = 'public'
  ORDER BY n_distinct DESC
  LIMIT 20;
"

# Create index for commonly queried column
kubectl exec -it postgres-primary -- psql -c "
  CREATE INDEX CONCURRENTLY idx_parts_number ON parts(part_number);
"
```

#### If Connection Leaks

**Option 1: Restart Application Pods**
```bash
# Rollout restart application
kubectl rollout restart deployment/api -n production

# Monitor rollout
kubectl rollout status deployment/api -n production

# Wait for connections to be released
sleep 60

# Check connection count
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"
```

**Option 2: Increase Pool Timeout**
```bash
# Update connection pool configuration
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/dbPoolTimeout", "value": "30"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 3: Kill Idle Connections**
```bash
# Kill idle connections older than 10 minutes
kubectl exec -it postgres-primary -- psql -c "
  SELECT pg_terminate_backend(pid)
  FROM pg_stat_activity
  WHERE state = 'idle'
    AND now() - query_start > interval '10 minutes';
"

# Kill idle in transaction connections
kubectl exec -it postgres-primary -- psql -c "
  SELECT pg_terminate_backend(pid)
  FROM pg_stat_activity
  WHERE state = 'idle in transaction';
"
```

#### If Insufficient Pool Size

**Option 1: Increase Connection Pool Size**
```bash
# Update pool size in configuration
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/dbPoolSize", "value": "50"}]'

# Restart application
kubectl rollout restart deployment/api -n production

# Monitor
kubectl logs -l app=api -n production -f
```

**Option 2: Increase Database Max Connections**
```bash
# Check current max_connections
kubectl exec -it postgres-primary -- psql -c "SHOW max_connections;"

# Update max_connections in postgres config
kubectl exec -it postgres-primary -- bash -c "echo 'max_connections = 500' >> /etc/postgresql/postgresql.conf"

# Restart database (will cause brief outage)
kubectl delete pod postgres-primary -n production

# Verify new setting
kubectl exec -it postgres-primary -- psql -c "SHOW max_connections;"
```

**Option 3: Scale Down Application Replicas**
```bash
# Reduce application replicas temporarily
kubectl scale deployment api --replicas=5 -n production

# Monitor connection usage
watch -n 5 'kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"'
```

#### If Database Resource Exhaustion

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
            "requests": {"cpu": "4", "memory": "16Gi"},
            "limits": {"cpu": "8", "memory": "32Gi"}
          }
        }]
      }
    }
  }
}'

# This will cause rolling restart
kubectl rollout status statefulset/postgres-primary -n production
```

**Option 2: Enable Read Replicas for Read Queries**
```bash
# Check if read replicas exist
kubectl get pods -l app=postgres-replica -n production

# Configure application to read from replicas
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/dbReadReplicaEnabled", "value": "true"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 3: Kill Blocking Transactions**
```bash
# Find blocking transactions
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    blocked_locks.pid AS blocked_pid,
    blocked_activity.usename AS blocked_user,
    blocking_locks.pid AS blocking_pid,
    blocking_activity.usename AS blocking_user,
    blocked_activity.query AS blocked_statement,
    blocking_activity.query AS current_statement_in_blocking_process
  FROM pg_catalog.pg_locks blocked_locks
    JOIN pg_catalog.pg_stat_activity blocked_activity
      ON blocked_activity.pid = blocked_locks.pid
    JOIN pg_catalog.pg_locks blocking_locks
      ON blocking_locks.locktype = blocked_locks.locktype
    JOIN pg_catalog.pg_stat_activity blocking_activity
      ON blocking_activity.pid = blocking_locks.pid
  WHERE NOT blocked_locks.GRANTED;
"

# Kill blocking transactions
kubectl exec -it postgres-primary -- psql -c "
  SELECT pg_terminate_backend(blocking_pid)
  FROM (
    SELECT blocking_locks.pid AS blocking_pid
    FROM pg_catalog.pg_locks blocked_locks
      JOIN pg_catalog.pg_stat_activity blocked_activity
        ON blocked_activity.pid = blocked_locks.pid
      JOIN pg_catalog.pg_locks blocking_locks
        ON blocking_locks.locktype = blocked_locks.locktype
      JOIN pg_catalog.pg_stat_activity blocking_activity
        ON blocking_activity.pid = blocking_locks.pid
    WHERE NOT blocked_locks.GRANTED
  ) subquery;
"
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why connection pool exhaustion occurred
   - Document findings in RCA
   - Review application code for connection handling

2. **Code Improvements:**
   - Add connection cleanup in finally blocks
   - Implement connection pooling with proper sizing
   - Add connection timeout configuration
   - Review transaction handling

3. **Monitoring Improvements:**
   - Add connection pool usage alerts
   - Monitor long-running queries
   - Track connection count trends
   - Set up automated connection pool scaling

4. **Configuration Improvements:**
   - Optimize connection pool size based on load
   - Implement connection timeout
   - Configure maximum connection limits
   - Set up health checks for connection pool

5. **Database Optimization:**
   - Add missing indexes
   - Optimize slow queries
   - Implement query timeouts
   - Regular maintenance and vacuum

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Connection Pool Health**
```bash
# Check connection count
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"

# Check connection pool metrics
kubectl exec -it deployment/api -n production -- curl localhost:8080/metrics | grep pool

# Connection count should be < 80% of max
```

**Step 2: Verify Application Connectivity**
```bash
# Test application health
curl -f https://api.partsfinder.com/health

# Test database queries
curl -f https://api.partsfinder.com/v1/parts?limit=10

# No connection errors should occur
```

**Step 3: Check for Connection Leaks**
```bash
# Monitor connection count over time
watch -n 30 'kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity;"'

# Connection count should be stable, not increasing
```

**Step 4: Verify Query Performance**
```bash
# Check slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    query,
    mean_exec_time
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 5;
"

# Query times should be reasonable
```

**Step 5: Verify Customer Traffic**
```bash
# Check error rates
kubectl logs -l app=api -n production --since=5m | grep -i "connection\|timeout"

# Error rate should be < 1%
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Database continues to crash or become unresponsive
- Data corruption suspected
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Page Engineering Lead (after 1 hour)
4. Page DBA (if available)

---

## Related Information

**Related Runbooks:**
- [API Gateway Failures](./01-api-gateway-failures.md)
- [Database Performance Issues](./08-database-performance-issues.md)
- [Application Server Failures](./03-application-server-failures.md)

**Useful Commands:**
```bash
# Real-time connection monitoring
watch -n 5 'kubectl exec -it postgres-primary -- psql -c "SELECT count(*), state FROM pg_stat_activity GROUP BY state;"'

# Monitor slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT query, mean_exec_time, calls
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 10;
"

# Check locks
kubectl exec -it postgres-primary -- psql -c "
  SELECT * FROM pg_locks WHERE NOT granted;
"

# Application logs for database issues
kubectl logs -l app=api -n production --since=30m | grep -iE "database|postgres|connection|timeout"
```

**Monitoring Dashboards:**
- Database Overview
- Connection Pool Status
- Query Performance
- Database Resources

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Jane Smith (DBA)
**Next Review Date:** 2024-04-15
