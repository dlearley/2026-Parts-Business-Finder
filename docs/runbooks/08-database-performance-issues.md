# Runbook: Database Performance Issues

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving database performance issues at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Database query time > 30 seconds for 5+ minutes
- Database CPU > 95% for 5 minutes
- Database deadlock causing complete lockup

**Warning Alerts (P1/P2):**
- Database query time > 5 seconds for 15+ minutes
- Database CPU > 80% for 10 minutes
- Slow query count > 50 per minute
- Database connection wait time increasing

### Manual Detection Indicators
- Slow API responses
- Application timeouts
- Increased database query times in logs
- Database load alerts
- Customer complaints about performance

---

## Initial Assessment (5 minutes)

### Step 1: Confirm Database Performance

**Check database query performance:**
```bash
# Check current query activity
kubectl exec -it postgres-primary -- psql -c "
  SELECT pid, now() - query_start as duration, query
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '5 seconds'
  ORDER BY duration DESC
  LIMIT 20;
"

# Check slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT query, mean_exec_time, calls, total_exec_time
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 10;
"

# Check database load
kubectl top pod -l app=postgres-primary -n production
```

### Step 2: Check System Resources

**Check database resource usage:**
```bash
# Check CPU and memory
kubectl top pod -l app=postgres-primary -n production

# Check disk I/O
kubectl exec -it postgres-primary -- iostat -x 1 3

# Check disk space
kubectl exec -it postgres-primary -- df -h

# Check swap usage
kubectl exec -it postgres-primary -- free -h
```

### Step 3: Check Connection Statistics

**Check connection metrics:**
```bash
# Check active connections
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity WHERE state = 'active';"

# Check idle connections
kubectl exec -it postgres-primary -- psql -c "SELECT count(*) FROM pg_stat_activity WHERE state = 'idle';"

# Check waiting connections
kubectl exec -it postgres-primary -- psql -c "
  SELECT count(*)
  FROM pg_stat_activity
  WHERE wait_event_type = 'Lock';
"

# Check max connections
kubectl exec -it postgres-primary -- psql -c "SHOW max_connections;"
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Database Performance Issues
    │
    ├─ CPU usage high?
    │   ├─ YES → Check for resource-intensive queries
    │   └─ NO → Check other resources
    │
    ├─ Slow queries?
    │   ├─ YES → Identify and optimize
    │   └─ NO → Check locks
    │
    ├─ Locks/blocking?
    │   ├─ YES → Identify blocking queries
    │   └─ NO → Check connection pool
    │
    ├─ I/O bottleneck?
    │   ├─ YES → Check disk performance
    │   └─ NO → Check memory/cache
    │
    └─ Memory pressure?
        ├─ YES → Check shared buffers
        └─ NO → Check statistics
```

### Common Scenarios

#### Scenario 1: High CPU Usage

**Symptoms:**
- Database CPU > 80-95%
- Slow query execution
- Increased response times

**Diagnosis:**
```bash
# Identify CPU-intensive queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    query,
    mean_exec_time,
    calls,
    total_exec_time,
    mean_exec_time * calls as total_time_spent
  FROM pg_stat_statements
  ORDER BY total_time_spent DESC
  LIMIT 10;
"

# Check query plans
kubectl exec -it postgres-primary -- psql -c "
  EXPLAIN ANALYZE SELECT * FROM parts WHERE part_number = 'ABC123';
"

# Check parallel query usage
kubectl exec -it postgres-primary -- psql -c "
  SELECT * FROM pg_stat_progress_create_index;
"
```

**Common Causes:**
- Missing or inefficient indexes
- Full table scans
- Complex joins
- Large result sets
- Missing statistics
- Suboptimal query plans

#### Scenario 2: Slow Queries

**Symptoms:**
- Individual queries taking long time
- Query execution time increasing
- Timeouts on specific endpoints

**Diagnosis:**
```bash
# Find slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    query,
    mean_exec_time,
    max_exec_time,
    calls,
    rows
  FROM pg_stat_statements
  WHERE mean_exec_time > 1000
  ORDER BY mean_exec_time DESC
  LIMIT 20;
"

# Analyze query plan
kubectl exec -it postgres-primary -- psql -c "
  EXPLAIN (ANALYZE, BUFFERS, VERBOSE) SELECT * FROM orders WHERE created_at > NOW() - INTERVAL '7 days';
"

# Check for missing indexes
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
  LIMIT 30;
"

# Check index usage
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
  FROM pg_stat_user_indexes
  WHERE idx_scan = 0
  ORDER BY schemaname, tablename;
"
```

**Common Causes:**
- Missing indexes
- Incorrect indexes
- Out-of-date statistics
- Poorly written queries
- Large table scans
- Unnecessary joins

#### Scenario 3: Lock Contention

**Symptoms:**
- Queries waiting for locks
- Transactions timing out
- Reduced throughput

**Diagnosis:**
```bash
# Check for blocking queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    blocked_locks.pid AS blocked_pid,
    blocked_activity.usename AS blocked_user,
    blocking_locks.pid AS blocking_pid,
    blocking_activity.usename AS blocking_user,
    blocked_activity.query AS blocked_statement,
    blocking_activity.query AS current_statement_in_blocking_process,
    blocked_activity.application_name AS blocked_application,
    blocking_activity.application_name AS blocking_application
  FROM pg_catalog.pg_locks blocked_locks
    JOIN pg_catalog.pg_stat_activity blocked_activity
      ON blocked_activity.pid = blocked_locks.pid
    JOIN pg_catalog.pg_locks blocking_locks
      ON blocking_locks.locktype = blocked_locks.locktype
    JOIN pg_catalog.pg_stat_activity blocking_activity
      ON blocking_activity.pid = blocking_locks.pid
  WHERE NOT blocked_locks.GRANTED;
"

# Check lock waits
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    locktype,
    database,
    relation,
    page,
    tuple,
    virtualxid,
    transactionid,
    classid,
    objid,
    objsubid,
    virtualtransaction,
    pid,
    mode,
    granted
  FROM pg_locks
  WHERE NOT granted
  ORDER BY pid;
"

# Check long-running transactions
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    pid,
    now() - xact_start as duration,
    state,
    query
  FROM pg_stat_activity
  WHERE state IN ('idle in transaction', 'active')
    AND now() - xact_start > interval '5 minutes'
  ORDER BY duration DESC;
"
```

**Common Causes:**
- Long-running transactions
- Missing indexes causing row locks
- Hotspot contention
- Application holding locks too long
- Autovacuum issues

#### Scenario 4: I/O Bottleneck

**Symptoms:**
- High disk I/O wait
- Slow sequential scans
- Checkpoint activity

**Diagnosis:**
```bash
# Check disk I/O
kubectl exec -it postgres-primary -- iostat -x 1 5

# Check WAL activity
kubectl exec -it postgres-primary -- psql -c "
  SELECT * FROM pg_stat_wal;
"

# Check checkpoint activity
kubectl exec -it postgres-primary -- psql -c "
  SELECT * FROM pg_stat_bgwriter;
"

# Check relation size
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
  FROM pg_tables
  WHERE schemaname = 'public'
  ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
  LIMIT 20;
"
```

**Common Causes:**
- Insufficient I/O capacity
- Too many checkpoints
- High write throughput
- Unoptimized queries
- Large tables
- WAL archiving issues

#### Scenario 5: Memory Pressure

**Symptoms:**
- High swap usage
- Cache misses
- Poor hit ratios

**Diagnosis:**
```bash
# Check cache hit ratio
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    sum(heap_blks_read) as heap_read,
    sum(heap_blks_hit) as heap_hit,
    sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read)) as ratio
  FROM pg_statio_user_tables;
"

# Check shared buffer usage
kubectl exec -it postgres-primary -- psql -c "
  SELECT name, setting, unit
  FROM pg_settings
  WHERE name LIKE '%memory%' OR name LIKE '%buffer%';
"

# Check effective cache size
kubectl exec -it postgres-primary -- psql -c "SHOW effective_cache_size;"

# Check work memory
kubectl exec -it postgres-primary -- psql -c "SHOW work_mem;"
```

**Common Causes:**
- Insufficient shared buffers
- Poor work_mem setting
- Inadequate effective_cache_size
- Large sorts and hash joins
- Memory leaks in extensions

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### For High CPU Usage

**Option 1: Kill Long-Running Queries**
```bash
# Identify long-running queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT pid, now() - query_start as duration, query
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '30 minutes';
"

# Terminate specific queries
kubectl exec -it postgres-primary -- psql -c "SELECT pg_terminate_backend(PID);"

# Terminate all queries running > 30 minutes
kubectl exec -it postgres-primary -- psql -c "
  SELECT pg_terminate_backend(pid)
  FROM pg_stat_activity
  WHERE state = 'active'
    AND now() - query_start > interval '30 minutes';
"
```

**Option 2: Add Missing Indexes**
```bash
# Create index on frequently queried column
kubectl exec -it postgres-primary -- psql -c "
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_parts_number ON parts(part_number);
"

# Create composite index
kubectl exec -it postgres-primary -- psql -c "
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_created_status
  ON orders(created_at, status);
"

# Create partial index
kubectl exec -it postgres-primary -- psql -c "
  CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_parts_active
  ON parts(category_id) WHERE status = 'active';
"
```

**Option 3: Update Statistics**
```bash
# Update table statistics
kubectl exec -it postgres-primary -- psql -c "ANALYZE parts;"
kubectl exec -it postgres-primary -- psql -c "ANALYZE orders;"
kubectl exec -it postgres-primary -- psql -c "ANALYZE customers;"

# Update all statistics
kubectl exec -it postgres-primary -- psql -c "ANALYZE VERBOSE;"
```

#### For Slow Queries

**Option 1: Enable Query Caching (Application Layer)**
```bash
# Check if caching is available in application
kubectl get configmap api-config -n production -o yaml | grep cache

# Enable result caching
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/queryCacheEnabled", "value": "true"}]'

# Restart application
kubectl rollout restart deployment/api -n production
```

**Option 2: Optimize Query in Application**
```bash
# Identify the slow query endpoint
kubectl logs -l app=api -n production --since=30m | grep "duration_ms" | sort -rn | head -20

# If query fix can be done quickly, implement hotfix
# Otherwise, add query timeout to prevent runaway queries
```

**Option 3: Implement Materialized Views**
```bash
# Create materialized view for expensive queries
kubectl exec -it postgres-primary -- psql -c "
  CREATE MATERIALIZED VIEW IF NOT EXISTS mv_order_summary AS
  SELECT
    DATE(created_at) as order_date,
    COUNT(*) as order_count,
    SUM(total_amount) as total_revenue
  FROM orders
  WHERE status = 'completed'
  GROUP BY DATE(created_at);
"

# Create index on materialized view
kubectl exec -it postgres-primary -- psql -c "
  CREATE INDEX ON mv_order_summary(order_date);
"

# Schedule refresh
kubectl exec -it postgres-primary -- psql -c "
  SELECT cron.schedule('refresh-order-summary', '*/5 * * * *', 'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_order_summary');
"
```

#### For Lock Contention

**Option 1: Kill Blocking Transactions**
```bash
# Find and kill blocking queries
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

**Option 2: Reduce Transaction Scope**
```bash
# This requires application code changes
# As temporary fix, kill long idle transactions
kubectl exec -it postgres-primary -- psql -c "
  SELECT pg_terminate_backend(pid)
  FROM pg_stat_activity
  WHERE state = 'idle in transaction'
    AND now() - xact_start > interval '5 minutes';
"
```

**Option 3: Increase Lock Timeout**
```bash
# Increase lock timeout
kubectl exec -it postgres-primary -- psql -c "ALTER SYSTEM SET lock_timeout = '30s';"

# Reload configuration
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"
```

#### For I/O Bottleneck

**Option 1: Increase effective_cache_size**
```bash
# Increase effective cache size
kubectl exec -it postgres-primary -- psql -c "ALTER SYSTEM SET effective_cache_size = '8GB';"

# Increase shared buffers
kubectl exec -it postgres-primary -- psql -c "ALTER SYSTEM SET shared_buffers = '2GB';"

# Reload configuration
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"
```

**Option 2: Tune Checkpoint Parameters**
```bash
# Reduce checkpoint frequency
kubectl exec -it postgres-primary -- psql -c "
  ALTER SYSTEM SET checkpoint_completion_target = 0.9;
  ALTER SYSTEM SET max_wal_size = '4GB';
  ALTER SYSTEM SET min_wal_size = '1GB';
"

# Reload configuration
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"
```

**Option 3: Enable Parallel Query**
```bash
# Enable parallel queries
kubectl exec -it postgres-primary -- psql -c "
  ALTER SYSTEM SET max_parallel_workers_per_gather = 4;
  ALTER SYSTEM SET max_parallel_workers = 16;
  ALTER SYSTEM SET max_parallel_maintenance_workers = 4;
"

# Reload configuration
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"
```

#### For Memory Pressure

**Option 1: Increase Memory Allocation**
```bash
# Update Kubernetes resources
kubectl patch statefulset postgres-primary -n production -p '{
  "spec": {
    "template": {
      "spec": {
        "containers": [{
          "name": "postgres",
          "resources": {
            "limits": {"memory": "32Gi"},
            "requests": {"memory": "16Gi"}
          }
        }]
      }
    }
  }
}'

# Update PostgreSQL configuration
kubectl exec -it postgres-primary -- psql -c "
  ALTER SYSTEM SET shared_buffers = '8GB';
  ALTER SYSTEM SET effective_cache_size = '24GB';
  ALTER SYSTEM SET work_mem = '64MB';
"

# Reload configuration and restart
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"
kubectl rollout restart statefulset/postgres-primary -n production
```

**Option 2: Optimize Memory Settings**
```bash
# Check current settings
kubectl exec -it postgres-primary -- psql -c "SHOW ALL;" | grep memory

# Tune based on available memory (assuming 16GB total)
kubectl exec -it postgres-primary -- psql -c "
  ALTER SYSTEM SET shared_buffers = '4GB';
  ALTER SYSTEM SET effective_cache_size = '12GB';
  ALTER SYSTEM SET work_mem = '32MB';
  ALTER SYSTEM SET maintenance_work_mem = '1GB';
"

# Reload configuration
kubectl exec -it postgres-primary -- psql -c "SELECT pg_reload_conf();"
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why performance degraded
   - Document findings in RCA
   - Review database schema

2. **System Improvements:**
   - Add missing indexes
   - Optimize slow queries
   - Implement query caching
   - Add monitoring for slow queries

3. **Infrastructure Improvements:**
   - Scale up database resources
   - Implement read replicas
   - Add connection pooling (PgBouncer)
   - Optimize storage performance

4. **Process Improvements:**
   - Regular ANALYZE and VACUUM
   - Query review in code review
   - Performance testing before deployment
   - Database capacity planning

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify CPU Usage**
```bash
# Check CPU usage
kubectl top pod -l app=postgres-primary -n production

# CPU should be < 80%
```

**Step 2: Verify Query Performance**
```bash
# Check slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT query, mean_exec_time
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 5;
"

# Query times should be normal
```

**Step 3: Verify Lock Contention**
```bash
# Check for blocked queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT count(*)
  FROM pg_locks
  WHERE NOT granted;
"

# Should be 0 or very low
```

**Step 4: Verify Cache Hit Ratio**
```bash
# Check cache hit ratio
kubectl exec -it postgres-primary -- psql -c "
  SELECT
    sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read)) as ratio
  FROM pg_statio_user_tables;
"

# Should be > 0.95 (95%)
```

**Step 5: Verify Application Performance**
```bash
# Test API endpoints
curl -w "@curl-format.txt" -o /dev/null -s https://api.partsfinder.com/v1/parts

# Response times should be normal
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 30 minutes
- Database performance continues to degrade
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
- [Database Connection Pool Exhaustion](./02-database-connection-pool-exhaustion.md)
- [Application Server Failures](./03-application-server-failures.md)
- [Performance Degradation](./09-performance-degradation.md)

**Useful Commands:**
```bash
# Real-time query monitoring
watch -n 2 'kubectl exec -it postgres-primary -- psql -c "
  SELECT pid, now() - query_start as duration, query
  FROM pg_stat_activity
  WHERE state = '\''active'\''
  ORDER BY duration DESC
  LIMIT 10;
"'

# Monitor slow queries
kubectl exec -it postgres-primary -- psql -c "
  SELECT query, mean_exec_time, calls
  FROM pg_stat_statements
  ORDER BY mean_exec_time DESC
  LIMIT 20;
"

# Check lock status
kubectl exec -it postgres-primary -- psql -c "
  SELECT count(*) FROM pg_locks WHERE NOT granted;
"
```

**Monitoring Dashboards:**
- Database Overview
- Query Performance
- Database Resources
- Lock Monitoring

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Jane Smith (DBA)
**Next Review Date:** 2024-04-15
