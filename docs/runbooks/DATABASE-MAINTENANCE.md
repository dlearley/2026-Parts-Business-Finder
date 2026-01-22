# Database Maintenance Runbook

**Document Version**: 1.0
**Last Updated**: 2025-01-22
**Owner**: DBA Team
**Review Frequency**: Monthly

---

## Purpose

This runbook provides comprehensive procedures for maintaining PostgreSQL databases for the 2026 Parts Business Finder platform. Regular maintenance ensures optimal performance, prevents issues, and extends database reliability.

## Maintenance Schedule

### Daily (Automated)
- [ ] Log file rotation and archiving
- [ ] Basic connectivity checks
- [ ] Replication lag monitoring
- [ ] Alert response

### Weekly (Automated)
- [ ] Statistics collection
- [ ] Index usage analysis
- [ ] Dead tuple monitoring
- [ ] Connection pool monitoring

### Monthly (Manual/Supervised)
- [ ] VACUUM FULL on critical tables
- [ ] Index rebuild for highly fragmented indexes
- [ ] Database size growth analysis
- [ ] Query performance review
- [ ] Configuration optimization
- [ ] Backup verification

### Quarterly (Manual)
- [ ] Comprehensive health check
- [ ] Major version readiness assessment
- [ ] Disaster recovery drill
- [ ] Capacity planning review
- [ ] Security audit

---

## Maintenance Procedures

### 1. VACUUM Operations

#### Standard VACUUM (Non-blocking)

```bash
# Connect to database
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Run VACUUM ANALYZE on all tables
    VACUUM ANALYZE;
    
    -- Alternative: VACUUM specific high-activity tables
    VACUUM ANALYZE leads;
    VACUUM ANALYZE deals;
    VACUUM ANALYZE users;
  "

# Monitor VACUUM progress
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      pid,
      now() - xact_start as duration,
      query 
    FROM pg_stat_activity 
    WHERE query LIKE '%VACUUM%' 
    AND query NOT LIKE '%pg_stat_activity%';
  "
```

**When to Run**: Weekly during low-traffic period (2-4 AM)
**Expected Duration**: 5-15 minutes for standard VACUUM
**Impact**: Minimal, runs concurrently with normal operations

#### VACUUM FULL (Blocking - Use with Caution)

```bash
# WARNING: VACUUM FULL locks tables and rewrites them
# Only use for severe bloat or after massive deletes

# Check table bloat first
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as total_size,
      n_live_tup,
      n_dead_tup,
      round((n_dead_tup::float / NULLIF(n_live_tup, 0) * 100), 2) as dead_tup_percent
    FROM pg_stat_user_tables
    WHERE n_dead_tup > 1000
    ORDER BY dead_tup_percent DESC
    LIMIT 10;
  "

# If bloat > 50%, consider VACUUM FULL
#
# Schedule during maintenance window!
# kubectl exec -it postgres-primary-0 -n parts-finder -- \
#   psql -U postgres -d partsfinder -c "
#     VACUUM FULL VERBOSE leads;
#   "
```

**When to Run**: Only during maintenance window for severely bloated tables
**Expected Duration**: 1-30 minutes depending on table size
**Impact**: TABLE LOCK - No reads or writes during operation

#### Automated VACUUM Monitoring

```bash
# Check if autovacuum is keeping up
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      last_vacuum,
      last_autovacuum,
      last_analyze,
      last_autoanalyze
    FROM pg_stat_user_tables
    WHERE last_autovacuum < now() - interval '7 days'
    ORDER BY last_autovacuum DESC;
  "
```

---

### 2. ANALYZE Statistics Collection

#### Manual ANALYZE

```bash
# Update statistics for query planner
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Analyze all tables
    ANALYZE VERBOSE;
    
    -- Or analyze specific tables with high churn
    ANALYZE VERBOSE leads;
    ANALYZE VERBOSE deals;
    ANALYZE VERBOSE users;
    ANALYZE VERBOSE products;
  "

# Analyze with custom statistics target for critical tables
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Set higher statistics target for frequently queried columns
    ALTER TABLE leads ALTER COLUMN status SET STATISTICS 1000;
    ALTER TABLE leads ALTER COLUMN created_at SET STATISTICS 1000;
    ALTER TABLE leads ALTER COLUMN score SET STATISTICS 1000;
    
    -- Analyze to collect new statistics
    ANALYZE leads;
  "
```

**When to Run**: After bulk inserts/updates or weekly
**Expected Duration**: 2-10 minutes
**Impact**: Minimal, reads table contents but doesn't lock

#### Check Stale Statistics

```bash
# Identify tables with stale statistics
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      n_live_tup,
      n_mod_since_analyze,
      last_analyze,
      last_autoanalyze,
      round((n_mod_since_analyze::float / NULLIF(n_live_tup, 0) * 100), 2) as modification_percent
    FROM pg_stat_user_tables
    WHERE n_mod_since_analyze > 100
    ORDER BY modification_percent DESC
    LIMIT 10;
  "
```

**Action Required**: If modification_percent > 10%, run ANALYZE

---

### 3. Index Maintenance

#### Index Usage Analysis

```bash
# Find unused or rarely used indexes
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      indexname,
      idx_scan as times_used,
      pg_size_pretty(pg_relation_size(indexrelid)) as index_size,
      idx_tup_read,
      idx_tup_fetch
    FROM pg_stat_user_indexes
    JOIN pg_index USING (indexrelid)
    WHERE idx_scan < 10  -- Used less than 10 times
    AND indisunique = false  -- Not a unique constraint
    AND idx_scan > 0  -- Exclude system indexes
    ORDER BY pg_relation_size(indexrelid) DESC;
  "

# Find missing indexes (sequential scans on large tables)
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      seq_scan,
      idx_scan,
      seq_scan::float / NULLIF(seq_scan + idx_scan, 0) as scan_ratio,
      pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) as table_size
    FROM pg_stat_user_tables
    WHERE seq_scan + idx_scan > 10000
    AND seq_scan::float / NULLIF(seq_scan + idx_scan, 0) > 0.9
    ORDER BY pg_relation_size(schemaname||'.'||tablename) DESC;
  "
```

**When to Review**: Monthly
**Action**: Consider dropping unused indexes, create missing ones

#### Index Fragmentation Analysis

```bash
# Check index bloat and fragmentation
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      indexname,
      round(100 * (pg_relation_size(indexrelid)::float / NULLIF(pg_relation_size(relid), 0)), 2) as index_ratio,
      pg_size_pretty(pg_relation_size(indexrelid)) as index_size,
      idx_scan
    FROM pg_stat_user_indexes
    WHERE pg_relation_size(indexrelid) > 1000000  -- > 1MB
    ORDER BY pg_relation_size(indexrelid) DESC;
  "

# Rebuild heavily bloated indexes (requires ACCESS EXCLUSIVE lock)
#
# kubectl exec -it postgres-primary-0 -n parts-finder -- \
#   psql -U postgres -d partsfinder -c "
#     REINDEX INDEX CONCURRENTLY idx_leads_email;
#     REINDEX INDEX CONCURRENTLY idx_leads_status;
#   "
```

**When to Run**: When index bloat > 50% or during maintenance window
**Expected Duration**: 1-10 minutes per index (CONCURRENTLY avoids locks)

---

### 4. Connection Pool Management

#### Connection Pool Monitoring

```bash
# Monitor connection usage and idle connections
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      count(*) as total,
      count(*) FILTER (WHERE state = 'active') as active,
      count(*) FILTER (WHERE state = 'idle') as idle,
      count(*) FILTER (WHERE state = 'idle in transaction') as idle_in_tx,
      count(*) FILTER (WHERE wait_event_type = 'Lock') as waiting_for_lock
    FROM pg_stat_activity
    WHERE backend_type = 'client backend';
  "

# Check connection pool efficiency
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      datname,
      usename,
      application_name,
      client_addr,
      backend_start,
      state,
      query
    FROM pg_stat_activity
    WHERE state = 'idle'
    AND backend_start < now() - interval '5 minutes'
    ORDER BY backend_start;
  "
```

**Action**: If idle connections > 50% of total, reduce pool size

#### Connection Pool Tuning

```bash
# View current connection limit
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SHOW max_connections;
    SHOW shared_buffers;
    SHOW effective_cache_size;
  "

# Adjust connection pool settings (requires restart/reload)
# Update via ConfigMap and restart pods
kubectl patch configmap db-config -n parts-finder --patch '
{
  "data": {
    "max_connections": "100",
    "shared_buffers": "16GB",
    "effective_cache_size": "48GB",
    "work_mem": "64MB",
    "maintenance_work_mem": "2GB"
  }
}'
```

---

### 5. Query Performance Optimization

#### Find Slow Queries

```bash
# Check pg_stat_statements for query performance
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      substr(query, 1, 100) as short_query,
      calls,
      total_exec_time::decimal(10,2) as total_time_ms,
      mean_exec_time::decimal(10,2) as mean_time_ms,
      stddev_exec_time::decimal(10,2) as stddev_ms,
      rows,
      100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) AS hit_percent
    FROM pg_stat_statements
    WHERE query NOT LIKE '%pg_stat_statements%'
    ORDER BY mean_exec_time DESC
    LIMIT 20;
  "

# Find queries doing full table scans
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      seq_scan,
      idx_scan,
      seq_scan::float / NULLIF(seq_scan + idx_scan, 0) as table_scan_ratio,
      pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) as table_size
    FROM pg_stat_user_tables
    WHERE seq_scan > 1000
    ORDER BY seq_scan DESC
    LIMIT 10;
  "
```

**When to Review**: Weekly
**Action**: Optimize queries with high mean time or full scans

#### Explain Query Plans

```bash
# Analyze specific slow query
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    EXPLAIN (ANALYZE, BUFFERS, FORMAT YAML)
    SELECT 
      l.*,
      d.dealer_name
    FROM leads l
    LEFT JOIN dealers d ON l.assigned_to = d.id
    WHERE l.status = 'new'
    AND l.created_at > NOW() - interval '7 days'
    ORDER BY l.score DESC
    LIMIT 100;
  "
```

---

### 6. Table and Partition Management

#### Partition Maintenance (For Large Tables)

```bash
# Check partition sizes
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      schemaname,
      tablename,
      pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as total_size
    FROM pg_tables
    WHERE tablename LIKE 'leads_%' OR tablename LIKE 'events_%'
    ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
  "

# Create new partitions for upcoming month (automated in app, but verify)
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Check if next month's partition exists
    SELECT 
      tablename
    FROM pg_tables
    WHERE tablename = 'leads_' || to_char(NOW() + interval '1 month', 'YYYY_MM');
  "

# Archive old partitions (example: move to S3)
#
# pg_dump -t 'leads_2024_01' | aws s3 cp - s3://partsfinder-archive/2024/01/leads.sql
# DROP TABLE leads_2024_01;
```

---

### 7. Database Backup and Recovery Testing

#### Backup Verification

```bash
# Check automated backup status (RDS)
aws rds describe-db-snapshots \
  --db-instance-identifier partsfinder-primary \
  --snapshot-type automated \
  --query 'DBSnapshots[0].{Status:Status,Created:SnapshotCreateTime}'

# Check backup retention
aws rds describe-db-instances \
  --db-instance-identifier partsfinder-primary \
  --query 'DBInstances[0].BackupRetentionPeriod'

# Test point-in-time recovery window
aws rds describe-db-instances \
  --db-instance-identifier partsfinder-primary \
  --query 'DBInstances[0].LatestRestorableTime'
```

#### Manual Backup for Critical Operations

```bash
# Create manual snapshot before major changes
aws rds create-db-snapshot \
  --db-instance-identifier partsfinder-primary \
  --db-snapshot-identifier "partsfinder-pre-$(date +%Y%m%d-%H%M%S)"

# Monitor snapshot creation
aws rds wait db-snapshot-available \
  --db-snapshot-identifier "partsfinder-pre-$(date +%Y%m%d-%H%M%S)"

# List recent snapshots
aws rds describe-db-snapshots \
  --db-instance-identifier partsfinder-primary \
  --query 'DBSnapshots[?SnapshotCreateTime>=`2025-01-01`].{ID:DBSnapshotIdentifier,Created:SnapshotCreateTime}'
```

---

### 8. Configuration Optimization

#### Performance Settings Review

```bash
# Check current performance settings
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT name, setting, unit, context
    FROM pg_settings
    WHERE name IN (
      'shared_buffers',
      'effective_cache_size',
      'work_mem',
      'maintenance_work_mem',
      'checkpoint_timeout',
      'max_wal_size',
      'random_page_cost',
      'effective_io_concurrency'
    )
    ORDER BY name;
  "

# Calculate recommended settings based on instance size
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Memory settings for db.r6g.2xlarge (64GB RAM)
    -- shared_buffers: 25% of RAM = 16GB
    -- effective_cache_size: 75% of RAM = 48GB
    -- work_mem: (RAM - shared_buffers) / (max_connections * 3) = ~64MB
  "
```

---

### 9. Security Maintenance

#### Access Audit

```bash
# Review database users and privileges
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "\du"

# Check for privileged access
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      usename,
      usesuper,
      userepl,
      usecreatedb,
      usesuper
    FROM pg_user
    WHERE usesuper = true OR userepl = true;
  "

# Audit connection sources
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      client_addr,
      count(*) as connection_count,
      max(backend_start) as latest_connection
    FROM pg_stat_activity
    WHERE client_addr IS NOT NULL
    GROUP BY client_addr
    ORDER BY connection_count DESC;
  "
```

---

### 10. Automated Maintenance Setup

#### pg_cron for Scheduled Tasks

```bash
# Install pg_cron extension for scheduled maintenance
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    
    -- Grant usage to application user
    GRANT USAGE ON SCHEMA cron TO app_user;
  "

# Schedule weekly maintenance
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Weekly VACUUM ANALYZE on Sunday at 2 AM
    SELECT cron.schedule(
      'weekly_vacuum',
      '0 2 * * 0',  -- At 2:00 AM on Sunday
      'VACUUM ANALYZE'
    );
    
    -- Daily statistics update on frequently updated tables
    SELECT cron.schedule(
      'daily_analyze',
      '0 3 * * *',  -- At 3:00 AM daily
      'ANALYZE leads; ANALYZE deals; ANALYZE users'
    );
    
    -- Hourly log cleanup (keep only last 7 days)
    SELECT cron.schedule(
      'hourly_log_cleanup',
      '0 * * * *',  -- Every hour
      $$DELETE FROM activity_logs WHERE created_at < NOW() - interval '7 days'$$
    );
  "

# List scheduled jobs
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "SELECT * FROM cron.job;"
```

---

## Maintenance Verification

### After Each Maintenance Operation

```bash
# Verify operation completed successfully
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    -- Check last VACUUM and ANALYZE times
    SELECT 
      tablename,
      last_vacuum,
      last_autovacuum,
      last_analyze,
      last_autoanalyze
    FROM pg_stat_user_tables
    ORDER BY last_analyze DESC NULLS LAST
    LIMIT 10;
  "

# Check database size after maintenance
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT 
      pg_size_pretty(pg_database_size('partsfinder')) as database_size,
      pg_size_pretty(pg_database_size('partsfinder') - pg_database_size('partsfinder') * 0.95) as estimated_savings;
  "

# Performance test critical queries
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    EXPLAIN (ANALYZE, BUFFERS, TIMING OFF)
    SELECT count(*) FROM leads WHERE created_at > NOW() - interval '1 day';
  "
```

---

## Rollback Procedures

### Emergency Rollback

If maintenance causes issues:

```bash
# 1. Cancel running maintenance operations
kubectl exec -it postgres-primary-0 -n parts-finder -- \
  psql -U postgres -d partsfinder -c "
    SELECT pg_cancel_backend(pid) 
    FROM pg_stat_activity 
    WHERE query LIKE '%VACUUM%' OR query LIKE '%REINDEX%';
  "

# 2. Restore from backup if data corruption suspected
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier partsfinder-primary \
  --target-db-instance-identifier partsfinder-restored \
  --restore-time $(date -d '30 minutes ago' --iso-8601=seconds) \
  --db-instance-class db.r6g.2xlarge \
  --no-multi-az

# 3. Update application configuration to use restored instance
# Update connection strings in ConfigMap or secrets

# 4. Monitor application health
kubectl logs -f deployment/api-service -n parts-finder
```

---

## Maintenance Log

### Document All Maintenance Activities

```bash
# Template for maintenance log entry
# File: /var/log/postgres-maintenance-$(date +%Y-%m).log

cat >> /var/log/postgres-maintenance.log << EOF
$(date '+%Y-%m-%d %H:%M:%S') - Database Maintenance
------------------------------------------------
Operator: $(whoami)
Maintenance Type: Monthly VACUUM and ANALYZE

Before:
- Database Size: $(kubectl exec postgres-primary-0 -n parts-finder -- psql -c "SELECT pg_size_pretty(pg_database_size('partsfinder'))")
- Free Space: $(kubectl exec postgres-primary-0 -n parts-finder -- psql -c "SELECT pg_size_pretty(pg_database_size('partsfinder') - pg_database_size('partsfinder') * 0.95)")
- Slow Queries: $(kubectl exec postgres-primary-0 -n parts-finder -- psql -c "SELECT count(*) FROM pg_stat_statements WHERE mean_exec_time > 1000")

Operations Performed:
- VACUUM ANALYZE on all tables
- Rebuilt index idx_leads_email (fragmentation > 60%)
- Updated statistics for leads, deals, users tables
- Cleaned up old activity_logs (> 7 days)

After:
- Database Size: $(kubectl exec postgres-primary-0 -n parts-finder -- psql -c "SELECT pg_size_pretty(pg_database_size('partsfinder'))")
- Free Space: $(kubectl exec postgres-primary-0 -n parts-finder -- psql -c "SELECT pg_size_pretty(pg_database_size('partsfinder') - pg_database_size('partsfinder') * 0.95)")
- Slow Queries: $(kubectl exec postgres-primary-0 -n parts-finder -- psql -c "SELECT count(*) FROM pg_stat_statements WHERE mean_exec_time > 1000")

Duration: $(echo "$(date +%s) - $(date -d '1 hour ago' +%s)" | bc) seconds
Issues: None / [Describe any issues]
Next Maintenance: $(date -d '+1 week' +%Y-%m-%d)

EOF
```

---

## Additional Resources

- [PostgreSQL Routine Maintenance](https://www.postgresql.org/docs/current/routine-vacuuming.html)
- [AWS RDS PostgreSQL Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html)
- [pg_cron Documentation](https://github.com/citusdata/pg_cron)
- [Performance Troubleshooting](../troubleshooting/SLOW-QUERIES.md)

---

## Change Log

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-01-22 | DBA Team | Initial runbook creation |