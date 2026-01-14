# Database Maintenance Runbook

## Purpose

Routine database operations to ensure optimal performance and reliability.

## Monthly Tasks

### Index Optimization

```bash
# Connect to database
psql $DATABASE_URL

# Identify missing indexes
SELECT schemaname, tablename, indexname
FROM pg_stat_user_indexes
WHERE idx_scan < 10
ORDER BY idx_scan;

# Check index bloat
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE idx_scan = 0;
```

### Vacuum Operations

```bash
# Analyze tables
ANALYZE;

# Vacuum (automatic in RDS but can be manual)
VACUUM ANALYZE;
```

### Connection Pool Health

```bash
# Check active connections
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';

# Identify long-running queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query
FROM pg_stat_activity
WHERE (now() - pg_stat_activity.query_start) > interval '5 minutes'
  AND state = 'active'
ORDER BY duration DESC;
```

### Query Performance Review

```bash
# Enable pg_stat_statements if not enabled
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

# Find slow queries
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;
```

## Backup Verification

```bash
# Create backup
./scripts/backup/backup-database.sh production

# Verify backup
./scripts/backup/verify-backup.sh backups/production-backup-<timestamp>.dump
```

## Restore Testing

```bash
# Run monthly restore drill
./scripts/backup/test-recovery.sh
```

## Database Migrations

```bash
# Review pending migrations
npx prisma migrate status

# Dry run
./scripts/database/migrate.sh production --dry-run

# Apply
./scripts/database/migrate.sh production
```

## Monitoring

- Track database CPU usage (target: < 75%)
- Track connection count (alert if > 80% of max)
- Track replication lag (if replicas exist)
- Track disk space (alert at 80%)

## Troubleshooting

### High Connection Count

```bash
# Identify connections by state
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;

# Terminate idle connections (if needed)
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle' AND now() - state_change > interval '10 minutes';
```

### Slow Queries

- Review query plans with EXPLAIN ANALYZE
- Add indexes where appropriate
- Consider query refactoring

### Disk Space

- Enable storage auto-scaling in RDS
- Evaluate log retention
- Archive old data
