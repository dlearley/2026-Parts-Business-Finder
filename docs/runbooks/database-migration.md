# Database Migration Runbook

## Overview

This runbook describes zero-downtime database migration procedures for the Parts Business Finder platform.

## Migration Principles

### Zero-Downtime Requirements

1. **Backward Compatibility**: Both old and new application versions must work with the schema
2. **Additive Changes**: Add new columns/tables before removing old ones
3. **Multi-Phase Migrations**: Split breaking changes across multiple deployments
4. **Rollback Capability**: Every migration must be reversible

### Migration Types

| Type | Risk | Downtime | Examples |
|------|------|----------|----------|
| Additive | Low | None | Add column, add table, add index |
| Modify | Medium | None | Rename with alias, change default |
| Destructive | High | Possible | Remove column, change type |

## Pre-Migration Checklist

- [ ] Migration tested in staging
- [ ] Rollback script prepared and tested
- [ ] Database backup taken
- [ ] Team notified of migration window
- [ ] Monitoring dashboards open
- [ ] Sufficient disk space for migration

## Standard Migration Procedure

### Step 1: Pre-Migration Backup

```bash
# Create pre-migration snapshot
./scripts/backup/backup-database.sh production --type pre-migration

# Verify backup
aws rds describe-db-snapshots \
    --db-instance-identifier parts-finder-primary \
    --query 'sort_by(DBSnapshots,&SnapshotCreateTime)[-1]'
```

### Step 2: Test Migration in Staging

```bash
# Apply migration to staging
./scripts/database/migrate.sh staging up

# Verify migration
./scripts/database/verify-migration.sh staging

# Test application
./scripts/tests/smoke-test.sh staging
```

### Step 3: Apply Migration to Production

```bash
# Run migration
./scripts/database/migrate.sh production up

# Monitor migration progress
watch -n 5 './scripts/database/migration-status.sh production'
```

### Step 4: Verify Migration

```bash
# Check schema
./scripts/database/verify-schema.sh production

# Check data integrity
./scripts/database/integrity-check.sh production

# Monitor application health
./scripts/deployment/status.sh production
```

### Step 5: Post-Migration Cleanup

```bash
# If migration successful, update documentation
# If issues found, rollback (see below)
```

## Multi-Phase Migration Example

### Adding a New Column (Replacing Old One)

**Phase 1: Add New Column**

```sql
-- Migration: add_new_price_column
ALTER TABLE parts ADD COLUMN price_decimal DECIMAL(10,2);
```

Deploy code that writes to both columns.

**Phase 2: Backfill Data**

```sql
-- Migration: backfill_price_decimal
UPDATE parts 
SET price_decimal = price_cents / 100.0 
WHERE price_decimal IS NULL;
```

Deploy code that reads from new column.

**Phase 3: Remove Old Column**

```sql
-- Migration: remove_old_price_column
ALTER TABLE parts DROP COLUMN price_cents;
```

Remove dual-write code.

## Index Management

### Adding Index (Zero Downtime)

```sql
-- Use CONCURRENTLY to avoid locking
CREATE INDEX CONCURRENTLY idx_parts_category 
ON parts (category_id);
```

```bash
# Via script
./scripts/database/create-index.sh production \
    --table parts \
    --column category_id \
    --concurrent
```

### Removing Index

```sql
DROP INDEX CONCURRENTLY IF EXISTS idx_parts_old_index;
```

## Large Table Migrations

### Batch Updates

```bash
# For large data backfills, use batched approach
./scripts/database/batch-update.sh production \
    --table parts \
    --query "UPDATE parts SET new_col = old_col WHERE new_col IS NULL" \
    --batch-size 10000 \
    --sleep 1
```

### Table Restructuring

For major structural changes:

1. Create new table
2. Set up triggers to sync data
3. Migrate existing data in batches
4. Switch application to new table
5. Remove old table and triggers

## Rollback Procedures

### Rollback Last Migration

```bash
# Rollback
./scripts/database/migrate.sh production down

# Verify rollback
./scripts/database/verify-schema.sh production
```

### Restore from Backup

If migration caused data corruption:

```bash
# Stop writes
kubectl scale deployment parts-api -n production --replicas=0

# Restore from pre-migration backup
./scripts/backup/restore-database.sh production --backup <snapshot-id>

# Resume service
kubectl scale deployment parts-api -n production --replicas=5
```

## Common Migrations

### Add Nullable Column

```sql
-- Safe: No data changes needed
ALTER TABLE parts ADD COLUMN description TEXT;
```

### Add Column with Default

```sql
-- PostgreSQL 11+: Instant (doesn't rewrite table)
ALTER TABLE parts ADD COLUMN active BOOLEAN DEFAULT true;
```

### Rename Column (Backward Compatible)

**Phase 1**: Add new column, copy data
```sql
ALTER TABLE parts ADD COLUMN sku VARCHAR(50);
UPDATE parts SET sku = part_number;
```

**Phase 2**: Update application to use new column

**Phase 3**: Remove old column
```sql
ALTER TABLE parts DROP COLUMN part_number;
```

### Change Column Type

**Safe approach using new column**:
```sql
-- Add new column
ALTER TABLE parts ADD COLUMN price_new DECIMAL(12,2);

-- Copy and convert data
UPDATE parts SET price_new = price_old::DECIMAL(12,2);

-- Rename columns
ALTER TABLE parts RENAME COLUMN price_old TO price_deprecated;
ALTER TABLE parts RENAME COLUMN price_new TO price;

-- Later: drop old column
ALTER TABLE parts DROP COLUMN price_deprecated;
```

## Monitoring During Migration

### Metrics to Watch

| Metric | Threshold | Action |
|--------|-----------|--------|
| Replication lag | > 30s | Pause migration |
| Lock waits | > 10 | Investigate |
| Query latency P95 | > 500ms | Pause if impacting users |
| Connection count | > 80% | Scale connection pool |

### Query to Check Locks

```sql
SELECT 
    pid,
    now() - pg_stat_activity.query_start AS duration,
    query,
    state
FROM pg_stat_activity
WHERE (now() - pg_stat_activity.query_start) > interval '5 minutes'
ORDER BY duration DESC;
```

## Emergency Procedures

### Migration Stuck

```bash
# Check running queries
./scripts/database/show-running-queries.sh production

# Kill stuck query (if safe)
./scripts/database/kill-query.sh production --pid <pid>
```

### High Replication Lag

```bash
# Pause migration
# Check replication status
./scripts/database/check-replication.sh production

# Wait for catch up before continuing
```

## Verification Checklist

After migration:
- [ ] Schema matches expected state
- [ ] Application health check passing
- [ ] No errors in application logs
- [ ] Query latency within normal range
- [ ] Data integrity verified
- [ ] Replication lag minimal

## Related Documents

- [Database Recovery](database-recovery.md)
- [Rollback Procedures](rollback.md)
- [Backup Procedures](backup-procedures.md)
