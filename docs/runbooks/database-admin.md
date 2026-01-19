# Database Administration Runbook

## Overview

Procedures for database administration, maintenance, backup, recovery, and troubleshooting.

## Database Architecture

- **Primary Database**: Master node (write operations)
- **Read Replicas**: Replica nodes (read operations)
- **Backup Strategy**: Automated daily backups + continuous WAL archiving
- **Replication**: Streaming replication (asynchronous)
- **High Availability**: Automatic failover configured

## Routine Database Operations

### Check Database Health

```bash
# Connect to database
psql -h $DB_HOST -U $DB_USER -d $DB_NAME

# Check connection stats
SELECT count(*) FROM pg_stat_activity;

# Check replication lag
SELECT EXTRACT(EPOCH FROM (now() - pg_last_xact_replay_timestamp())) AS lag_seconds;

# Check database size
SELECT pg_size_pretty(pg_database_size('production_db'));

# Check table sizes
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename))
FROM pg_tables
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
LIMIT 10;

# Check slow queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query
FROM pg_stat_activity
WHERE (now() - pg_stat_activity.query_start) > interval '5 minutes';
```

### Execute Database Migration

```bash
# Backup database before migration
./scripts/backup-db.sh

# Test migration in staging first
DB_ENV=staging ./migrate up

# Execute migration in production
DB_ENV=production ./migrate up

# Verify migration
./migrate version

# Validate data integrity
./scripts/verify-data-integrity.sh
```

### Analyze and Vacuum

```bash
# Connect to database
psql -h $DB_HOST -U $DB_USER -d $DB_NAME

# Analyze tables (update statistics)
ANALYZE;

# Vacuum to reclaim space
VACUUM;

# Vacuum full (requires lock, do during maintenance window)
VACUUM FULL;

# Auto-vacuum status
SELECT schemaname, relname, last_autovacuum, last_autoanalyze
FROM pg_stat_user_tables
ORDER BY last_autovacuum DESC NULLS LAST;
```

## Backup Operations

### Manual Backup

```bash
# Full database dump
pg_dump -h $DB_HOST -U $DB_USER -F c -b -v -f backup-$(date +%Y%m%d-%H%M%S).dump $DB_NAME

# Verify backup
pg_restore --list backup-$(date +%Y%m%d-%H%M%S).dump

# Upload to S3
aws s3 cp backup-$(date +%Y%m%d-%H%M%S).dump s3://backups/database/
```

### Verify Automated Backups

```bash
# List recent backups
aws s3 ls s3://backups/database/ --recursive | tail -10

# Download and verify latest backup
aws s3 cp s3://backups/database/latest.dump /tmp/verify-backup.dump
pg_restore --list /tmp/verify-backup.dump
```

## Restore Operations

### Point-in-Time Recovery

```bash
# 1. Stop application to prevent writes
kubectl scale deployment app-deployment --replicas=0 -n production

# 2. Restore from backup to specific point in time
pg_restore -h $DB_HOST -U $DB_USER -d $DB_NAME -v backup.dump

# 3. Verify data
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -c "SELECT COUNT(*) FROM critical_table;"

# 4. Restart application
kubectl scale deployment app-deployment --replicas=5 -n production
```

## Failover Procedures

### Manual Failover to Replica

```bash
# 1. Promote replica to master
pg_ctl promote -D /var/lib/postgresql/data

# 2. Update application connection strings
kubectl set env deployment/app-deployment DATABASE_HOST=$NEW_MASTER_HOST -n production

# 3. Verify connectivity
curl https://api.example.com/health/db

# 4. Set up new replica from old master (once recovered)
```

## Performance Tuning

### Identify Slow Queries

```bash
# Enable slow query logging (if not already enabled)
ALTER DATABASE production_db SET log_min_duration_statement = 1000; -- 1 second

# Find slow queries
SELECT query, calls, total_time, mean_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 20;

# Analyze specific query
EXPLAIN ANALYZE [your query here];
```

### Index Management

```bash
# Find missing indexes
SELECT schemaname, tablename, attname, n_distinct, correlation
FROM pg_stats
WHERE schemaname = 'public'
ORDER BY n_distinct DESC;

# Create index
CREATE INDEX CONCURRENTLY idx_users_email ON users(email);

# Find unused indexes
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0
ORDER BY pg_relation_size(indexrelid) DESC;

# Drop unused index
DROP INDEX CONCURRENTLY idx_old_unused_index;
```

### Connection Pool Management

```bash
# Check active connections
SELECT count(*), state FROM pg_stat_activity GROUP BY state;

# Kill long-running queries
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE pid <> pg_backend_pid()
AND query_start < now() - interval '10 minutes';

# Check connection pool stats (application side)
curl https://api.example.com/metrics | grep db_connections
```

## Troubleshooting

### High CPU Usage

```bash
# Identify expensive queries
SELECT pid, query, query_start, state
FROM pg_stat_activity
WHERE state = 'active'
ORDER BY query_start;

# Check for missing indexes
# Analyze query plans
# Consider query optimization or caching
```

### High Memory Usage

```bash
# Check shared buffers and work mem settings
SHOW shared_buffers;
SHOW work_mem;

# Check for memory leaks in connections
SELECT pid, usename, application_name, client_addr, backend_start, state,
       pg_size_pretty(pg_backend_memory_contexts.total_bytes)
FROM pg_stat_activity
JOIN pg_backend_memory_contexts USING (pid)
ORDER BY pg_backend_memory_contexts.total_bytes DESC;
```

### Replication Lag

```bash
# Check replication status
SELECT client_addr, state, sync_state, replay_lag
FROM pg_stat_replication;

# Check lag in seconds
SELECT EXTRACT(EPOCH FROM (now() - pg_last_xact_replay_timestamp())) AS lag_seconds;

# If lag is high:
# 1. Check network connectivity
# 2. Check disk I/O on replica
# 3. Check for long-running transactions on master
# 4. Consider adding more replicas to distribute read load
```

### Disk Space Issues

```bash
# Check disk usage
df -h /var/lib/postgresql

# Identify large tables
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename))
FROM pg_tables
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
LIMIT 10;

# Clear old WAL files (if safe)
# Run VACUUM to reclaim space
VACUUM FULL;

# Archive old data
# Implement data retention policies
```

## Security

### Access Control

```bash
# List users and roles
\du

# Grant permissions
GRANT SELECT, INSERT, UPDATE ON table_name TO app_user;

# Revoke permissions
REVOKE ALL ON table_name FROM old_user;

# Rotate passwords
ALTER USER app_user WITH PASSWORD 'new_secure_password';
```

### Audit Logging

```bash
# Enable audit logging
ALTER DATABASE production_db SET log_statement = 'all';

# Review audit logs
tail -f /var/log/postgresql/postgresql.log
```

## Emergency Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| DBA | [Name] | [Phone] | [Email] |
| DevOps Lead | [Name] | [Phone] | [Email] |
| On-Call Engineer | [Name] | [Phone] | [Email] |

## Related Documents

- [Backup and Recovery Runbook](./backup-recovery.md)
- [Database Backup SOP](../sops/database-backup.md)
- [Disaster Recovery Runbook](./disaster-recovery.md)
