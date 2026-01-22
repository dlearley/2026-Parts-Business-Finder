# Database Maintenance Guide - 2026 Parts Business Finder

## Overview

This document outlines the comprehensive database maintenance procedures for the 2026 Parts Business Finder platform. Regular maintenance is critical for maintaining optimal performance, preventing data bloat, and ensuring long-term system reliability.

## Maintenance Schedule

### Daily Maintenance Tasks

| Task | Frequency | Duration | Automated | Critical |
|------|-----------|----------|-----------|----------|
| Analyze high-activity tables | Daily | 5-10 min | ✅ | No |
| Check table bloat | Daily | 2-5 min | ✅ | No |
| Monitor slow queries | Daily | 1-3 min | ✅ | Yes |
| Connection pool health check | Daily | 1-2 min | ✅ | No |
| Cache performance review | Daily | 2-3 min | ✅ | No |

### Weekly Maintenance Tasks

| Task | Frequency | Duration | Automated | Critical |
|------|-----------|----------|-----------|----------|
| Vacuum high-activity tables | Weekly | 10-30 min | ✅ | No |
| Reindex bloated indexes | Weekly | 5-15 min | ✅ | No |
| Analyze partition health | Weekly | 5-10 min | ✅ | No |
| Performance baseline review | Weekly | 15-30 min | ❌ | No |
| Index usage analysis | Weekly | 10-20 min | ✅ | No |

### Monthly Maintenance Tasks

| Task | Frequency | Duration | Automated | Critical |
|------|-----------|----------|-----------|----------|
| Full database maintenance | Monthly | 30-60 min | ❌ | Yes |
| Statistics update | Monthly | 5-15 min | ✅ | No |
| Partition creation/cleanup | Monthly | 10-30 min | ✅ | No |
| Security audit | Monthly | 30-60 min | ❌ | Yes |
| Backup verification | Monthly | 15-30 min | ✅ | Yes |

## Automated Maintenance Functions

### Daily Maintenance Job

```sql
-- Execute daily maintenance
SELECT daily_maintenance_job();
```

This function performs:
- ANALYZE on frequently updated tables (leads, deals, contacts, users, organizations)
- ANALYZE on partitioned tables
- Bloat analysis and reporting
- Performance metrics collection

### Weekly Maintenance Job

```sql
-- Execute weekly maintenance
SELECT weekly_maintenance_job();
```

This function performs:
- Index bloat analysis
- REINDEX on bloated indexes (>20% bloat)
- Comprehensive performance review
- Unused index identification

### Performance Health Check

```sql
-- Get comprehensive health report
SELECT get_database_health();
```

Returns detailed health metrics including:
- Database size and growth
- Cache hit ratios
- Connection statistics
- Slow query counts
- Table-level statistics

## Manual Maintenance Procedures

### Daily Procedures

#### 1. Performance Review

```sql
-- Review yesterday's performance
SELECT 
    date_trunc('day', now()) as review_date,
    COUNT(*) as total_queries,
    ROUND(AVG(mean_time), 2) as avg_query_time,
    COUNT(CASE WHEN mean_time > 100 THEN 1 END) as slow_queries,
    ROUND(100.0 * COUNT(CASE WHEN mean_time > 100 THEN 1 END) / COUNT(*), 2) as slow_query_percentage
FROM pg_stat_statements
WHERE calls > 0
  AND query_start > now() - interval '1 day';
```

#### 2. Table Bloat Check

```sql
-- Identify tables requiring attention
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_size,
    ROUND((pg_total_relation_size(schemaname||'.'||tablename) - pg_relation_size(schemaname||'.'||tablename))::numeric / pg_total_relation_size(schemaname||'.'||tablename) * 100, 2) as index_bloat_percent,
    CASE 
        WHEN n_dead_tup > n_live_tup * 0.1 THEN 'HIGH_BLOAT'
        WHEN n_dead_tup > n_live_tup * 0.05 THEN 'MEDIUM_BLOAT'
        ELSE 'LOW_BLOAT'
    END as bloat_status
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
AND pg_total_relation_size(schemaname||'.'||tablename) > 100 * 1024 * 1024  -- 100MB+
ORDER BY n_dead_tup DESC;
```

### Weekly Procedures

#### 1. Index Analysis

```sql
-- Analyze index effectiveness
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    ROUND(idx_tup_read::numeric / GREATEST(idx_scan, 1), 2) as avg_tuples_per_scan,
    CASE 
        WHEN idx_scan = 0 THEN 'NEVER_USED'
        WHEN idx_scan < 100 THEN 'RARELY_USED'
        WHEN idx_scan < 1000 THEN 'OCCASIONALLY_USED'
        ELSE 'REGULARLY_USED'
    END as usage_category,
    pg_size_pretty(pg_relation_size(schemaname||'.'||indexname)) as index_size
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;
```

#### 2. Unused Index Cleanup

```sql
-- Identify and optionally drop unused indexes
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT schemaname, tablename, indexname
        FROM pg_stat_user_indexes 
        WHERE idx_scan = 0 
        AND schemaname = 'public'
        AND indexname NOT LIKE '%_pkey'
        ORDER BY pg_relation_size(schemaname||'.'||indexname) DESC
    ) LOOP
        RAISE NOTICE 'Unused index: %.%.%', r.schemaname, r.tablename, r.indexname;
        
        -- Uncomment to actually drop the index
        -- EXECUTE format('DROP INDEX %I.%I', r.schemaname, r.indexname);
    END LOOP;
END $$;
```

### Monthly Procedures

#### 1. Comprehensive Database Maintenance

```sql
-- Monthly comprehensive maintenance
DO $$
DECLARE
    table_name TEXT;
    maintenance_result JSON;
BEGIN
    -- Perform VACUUM ANALYZE on all user tables
    FOR table_name IN 
        SELECT tablename FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename NOT LIKE '%_partition'
        ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
    LOOP
        RAISE NOTICE 'Maintaining table: %', table_name;
        SELECT perform_table_maintenance(table_name, FALSE) INTO maintenance_result;
        RAISE NOTICE 'Result: %', maintenance_result;
    END LOOP;
    
    -- Run weekly maintenance as well
    SELECT weekly_maintenance_job() INTO maintenance_result;
    RAISE NOTICE 'Weekly maintenance completed: %', maintenance_result;
END $$;
```

#### 2. Statistics Refresh

```sql
-- Refresh statistics for all tables
ANALYZE VERBOSE;

-- Update planner statistics
SELECT pg_stat_reset();

-- Analyze specific large tables
ANALYZE leads;
ANALYZE deals;
ANALYZE activities_partition;
ANALYZE audit_logs_partition;
ANALYZE organizations;
ANALYZE users;
```

## Partition Maintenance

### Automated Partition Creation

The partition generation script automatically creates new partitions:

```bash
# Create new partitions for all table types
./scripts/generate-partition.sh create

# Show current partition status
./scripts/generate-partition.sh status

# Run maintenance on existing partitions
./scripts/generate-partition.sh maintain
```

### Partition Monitoring

```sql
-- Monitor partition sizes and usage
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = tablename) as row_count,
    (SELECT MAX(created_at) FROM (
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = tablename
    )) as last_activity
FROM pg_tables 
WHERE tablename LIKE '%_partition'
AND schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### Partition Cleanup

```bash
# Drop partitions older than retention period
./scripts/generate-partition.sh cleanup

# Custom cleanup with specific retention
PARTITION_RETENTION_MONTHS=6 ./scripts/generate-partition.sh cleanup
```

## Index Maintenance

### Automated Index Maintenance

```sql
-- Run automated index maintenance
SELECT perform_index_maintenance(NULL, 25.0);  -- 25% bloat threshold
```

### Manual Index Rebuild

```sql
-- Rebuild specific index
REINDEX INDEX CONCURRENTLY idx_leads_status_created;

-- Rebuild all indexes on a table
REINDEX TABLE CONCURRENTLY leads;

-- Rebuild all indexes in schema
REINDEX DATABASE parts_finder CONCURRENTLY;
```

### Index Creation Best Practices

```sql
-- Always use CONCURRENTLY in production
CREATE INDEX CONCURRENTLY idx_example ON table_name(columns);

-- Use appropriate index types
CREATE INDEX CONCURRENTLY idx_full_text ON table_name USING GIN(to_tsvector('english', column));

-- Consider partial indexes
CREATE INDEX CONCURRENTLY idx_active ON table_name(created_at) WHERE deleted_at IS NULL;

-- Use expression indexes for computed values
CREATE INDEX CONCURRENTLY idx_lower_email ON table_name(LOWER(email));
```

## Connection Pool Maintenance

### PgBouncer Health Check

```bash
# Check PgBouncer status
systemctl status pgbouncer

# Check connection pool statistics
echo "SHOW POOLS;" | nc localhost 6432
echo "SHOW STATS;" | nc localhost 6432
```

### Connection Pool Optimization

```ini
# Optimal settings for different workloads
[database_high_throughput]
pool_size = 25
reserve_pool_size = 5
pool_mode = transaction
server_lifetime = 3600

[database_read_heavy]
pool_size = 15
reserve_pool_size = 3
pool_mode = session
server_lifetime = 1800

[database_bulk_operations]
pool_size = 5
reserve_pool_size = 10
pool_mode = statement
server_lifetime = 600
```

### Connection Pool Tuning

```sql
-- Monitor connection usage
SELECT 
    state,
    COUNT(*) as connection_count,
    AVG(EXTRACT(EPOCH FROM (now() - state_change))) as avg_duration_in_state
FROM pg_stat_activity 
WHERE datname = current_database()
GROUP BY state;

-- Identify long-running connections
SELECT 
    pid,
    usename,
    application_name,
    state,
    EXTRACT(EPOCH FROM (now() - state_change)) as duration_in_state,
    LEFT(query, 100) as query_preview
FROM pg_stat_activity 
WHERE datname = current_database()
AND state_change < now() - interval '1 hour'
ORDER BY state_change;
```

## Cache Maintenance

### Redis Health Check

```bash
# Check Redis status
systemctl status redis

# Monitor Redis performance
redis-cli INFO
redis-cli SLOWLOG GET 10

# Check memory usage
redis-cli INFO MEMORY
```

### Cache Performance Review

```typescript
// Review cache performance
const stats = await cacheService.getStats();

console.log('Cache Statistics:', {
  hitRate: stats.hitRate,
  totalOperations: stats.totalOperations,
  avgResponseTime: stats.avgResponseTime,
  memoryUsage: stats.memoryUsage
});

// Clean up old cache entries
await cacheService.invalidateByPattern('temp:*');
await cacheService.invalidateByPattern('session:*');
```

### Cache Optimization

```typescript
// Optimize cache TTL values based on access patterns
const optimizedConfigs = {
  // Increase TTL for frequently accessed, rarely changed data
  orgSettings: { ttl: 7200 },      // 2 hours
  userPermissions: { ttl: 3600 },   // 1 hour
  
  // Decrease TTL for volatile data
  searchResults: { ttl: 30 },      // 30 seconds
  dashboardData: { ttl: 300 },     // 5 minutes
};

// Apply optimizations
await updateCacheConfigurations(optimizedConfigs);
```

## Performance Baseline Maintenance

### Baseline Updates

```sql
-- Update performance baseline
INSERT INTO performance_baselines (
    timestamp, 
    avg_query_time, 
    p95_query_time, 
    cache_hit_ratio,
    active_connections,
    database_size_gb
)
SELECT 
    now(),
    ROUND(AVG(mean_time), 2),
    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY mean_time),
    ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2),
    COUNT(CASE WHEN state = 'active' THEN 1 END),
    pg_database_size(current_database()) / 1024 / 1024 / 1024
FROM pg_stat_statements ps
CROSS JOIN pg_stat_activity sa
CROSS JOIN pg_stat_database sd
WHERE sa.datname = current_database()
AND sd.datname = current_database();
```

### Performance Regression Detection

```sql
-- Detect performance regressions
WITH current_performance AS (
    SELECT 
        AVG(mean_time) as current_avg_time,
        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY mean_time) as current_p95_time,
        COUNT(CASE WHEN mean_time > 100 THEN 1 END) as slow_query_count
    FROM pg_stat_statements
    WHERE calls > 100
),
baseline_performance AS (
    SELECT 
        avg_query_time as baseline_avg_time,
        p95_query_time as baseline_p95_time,
        slow_query_count as baseline_slow_count
    FROM performance_baselines
    ORDER BY timestamp DESC
    LIMIT 1
)
SELECT 
    cp.current_avg_time,
    bp.baseline_avg_time,
    ROUND((cp.current_avg_time - bp.baseline_avg_time) / bp.baseline_avg_time * 100, 2) as avg_time_change_percent,
    
    cp.current_p95_time,
    bp.baseline_p95_time,
    ROUND((cp.current_p95_time - bp.baseline_p95_time) / bp.baseline_p95_time * 100, 2) as p95_time_change_percent,
    
    CASE 
        WHEN (cp.current_avg_time - bp.baseline_avg_time) / bp.baseline_avg_time > 0.20 THEN 'PERFORMANCE_REGRESSION'
        WHEN (cp.current_avg_time - bp.baseline_avg_time) / bp.baseline_avg_time > 0.10 THEN 'PERFORMANCE_DEGRADATION'
        ELSE 'PERFORMANCE_OK'
    END as performance_status
FROM current_performance cp
CROSS JOIN baseline_performance bp;
```

## Emergency Maintenance Procedures

### Performance Emergency

#### Immediate Actions (0-5 minutes)

```sql
-- 1. Identify and kill long-running queries
SELECT 
    pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE 
    state = 'active'
    AND query_start < now() - interval '5 minutes'
    AND query NOT LIKE '%pg_stat_statements%';

-- 2. Clear connection pool
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE 
    state = 'idle in transaction'
    AND state_change < now() - interval '30 minutes';

-- 3. Emergency cache clear
FLUSHDB;  -- Clear Redis cache if needed
```

#### Short-term Actions (5-15 minutes)

```sql
-- 1. Force VACUUM on critical tables
VACUUM ANALYZE leads;
VACUUM ANALYZE deals;

-- 2. Update statistics
ANALYZE;

-- 3. Clear slow query cache
SELECT pg_stat_statements_reset();
```

### Database Emergency

#### Connection Issues

```sql
-- Check for connection exhaustion
SELECT 
    state,
    COUNT(*) as count
FROM pg_stat_activity
GROUP BY state;

-- Kill idle connections
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle'
AND state_change < now() - interval '2 hours';
```

#### Disk Space Emergency

```sql
-- Check disk usage
SELECT 
    pg_size_pretty(pg_database_size(current_database())) as database_size;

-- Identify large tables
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Clear old partitions if needed
-- (Use partition generation script cleanup)
```

## Maintenance Automation

### Cron Jobs

```bash
# Add to crontab

# Daily maintenance at 2 AM
0 2 * * * cd /home/engine/project && ./scripts/analyze-slow-queries.sh all

# Weekly maintenance on Sunday at 3 AM
0 3 * * 0 cd /home/engine/project && ./scripts/generate-partition.sh maintain

# Monthly maintenance on first day of month at 4 AM
0 4 1 * * cd /home/engine/project && ./scripts/analyze-slow-queries.sh baseline
```

### Systemd Services

```ini
# /etc/systemd/system/parts-finder-maintenance.service
[Unit]
Description=Parts Finder Database Maintenance
After=postgresql.service redis.service

[Service]
Type=oneshot
User=postgres
WorkingDirectory=/home/engine/project
ExecStart=/home/engine/project/scripts/analyze-slow-queries.sh all
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

```ini
# /etc/systemd/system/parts-finder-maintenance.timer
[Unit]
Description=Run Parts Finder Database Maintenance Daily
Requires=parts-finder-maintenance.service

[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target
```

## Maintenance Monitoring

### Maintenance Job Logging

```sql
-- Log maintenance activities
CREATE TABLE IF NOT EXISTS maintenance_log (
    id SERIAL PRIMARY KEY,
    job_type VARCHAR(50) NOT NULL,
    executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL,
    duration_seconds INTEGER,
    result JSON,
    error_message TEXT
);

-- Log daily maintenance
CREATE OR REPLACE FUNCTION log_maintenance_job()
RETURNS VOID AS $$
DECLARE
    start_time TIMESTAMP;
    end_time TIMESTAMP;
    duration INTEGER;
    result JSON;
BEGIN
    start_time := now();
    
    -- Run maintenance
    SELECT daily_maintenance_job() INTO result;
    
    end_time := now();
    duration := EXTRACT(EPOCH FROM (end_time - start_time))::INTEGER;
    
    -- Log result
    INSERT INTO maintenance_log (job_type, status, duration_seconds, result)
    VALUES ('daily_maintenance', 'SUCCESS', duration, result);
    
    EXCEPTION WHEN OTHERS THEN
        INSERT INTO maintenance_log (job_type, status, duration_seconds, error_message)
        VALUES ('daily_maintenance', 'FAILED', EXTRACT(EPOCH FROM (now() - start_time))::INTEGER, SQLERRM);
END;
$$ LANGUAGE plpgsql;
```

### Maintenance Alerts

```sql
-- Alert on maintenance failures
SELECT 
    ml.job_type,
    ml.executed_at,
    ml.status,
    ml.error_message
FROM maintenance_log ml
WHERE ml.status = 'FAILED'
  AND ml.executed_at > now() - interval '24 hours'
ORDER BY ml.executed_at DESC;
```

## Maintenance Best Practices

### 1. Schedule Maintenance During Low-Traffic Periods

- Schedule during off-peak hours
- Coordinate with application deployment windows
- Use rolling maintenance for critical systems

### 2. Test Maintenance Procedures

- Test on staging environment first
- Maintain rollback procedures
- Document all steps and outcomes

### 3. Monitor Maintenance Impact

- Track maintenance duration
- Monitor system performance during maintenance
- Alert on maintenance failures

### 4. Maintain Documentation

- Keep maintenance procedures up to date
- Document all configuration changes
- Maintain emergency contact information

### 5. Regular Review and Optimization

- Review maintenance effectiveness monthly
- Optimize maintenance schedules based on performance data
- Update procedures based on lessons learned

## Maintenance Troubleshooting

### Common Issues

#### Maintenance Jobs Taking Too Long

**Symptoms:**
- Daily maintenance exceeds scheduled time
- Performance degradation during maintenance

**Solutions:**
1. Reduce maintenance scope
2. Schedule more frequent, smaller maintenance windows
3. Optimize autovacuum settings
4. Consider index rebuild frequency

#### High Table Bloat Despite Maintenance

**Symptoms:**
- Tables show high bloat percentage
- Query performance degrading

**Solutions:**
1. Increase autovacuum frequency
2. Manual VACUUM during maintenance window
3. Review application update/delete patterns
4. Consider partitioning strategy

#### Index Maintenance Failing

**Symptoms:**
- REINDEX operations timing out
- Index corruption errors

**Solutions:**
1. Use CONCURRENTLY for index operations
2. Increase maintenance window duration
3. Check disk space availability
4. Monitor maintenance job logs

### Emergency Contacts

- **Database Team**: db-team@parts-finder.com
- **DevOps Team**: devops@parts-finder.com
- **On-Call Engineer**: [PagerDuty escalation]

---

*Last Updated: 2026-01-22*
*Version: 1.0*