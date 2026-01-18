---
title: Database Management SOP
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: high
---

# Database Management SOP

## Purpose
Guidelines for database maintenance, backups, restores, and migrations to ensure data integrity and availability.

## Backup Creation & Verification

### Automated Backups
- Daily full snapshots at 02:00 UTC.
- Continuous WAL (Write Ahead Log) archiving for Point-in-Time Recovery (PITR).

### Manual Backup (e.g., PostgreSQL)
```bash
pg_dump -h db.example.com -U username -d dbname > manual_backup_$(date +%F).sql
```

### Verification
- Weekly restore tests are conducted in the `backup-test` environment.
- Check backup logs: `grep "backup successful" /var/log/db-backup.log`.

## Restore Procedures

### Restore from Snapshot (Cloud Console)
1. Select the latest healthy snapshot.
2. Launch a new DB instance from the snapshot.
3. Update application environment variables to point to the new endpoint.
4. Verify data integrity.

### Point-in-Time Recovery (PITR)
Estimated Recovery Time: 30-60 minutes depending on data volume.
1. Determine the target timestamp (just before the incident).
2. Use the management console or CLI to initiate PITR to a new instance.
3. Switch traffic once ready.

## Migration Procedures
1. **Pre-migration**: Run a dry run in the staging environment.
2. **Backup**: Perform a manual snapshot before starting.
3. **Execution**:
   ```bash
   # Example for Node.js/Sequelize
   npm run db:migrate
   ```
4. **Verification**: Run `SELECT count(*) FROM schema_migrations` and verify application health.
5. **Rollback**: If failed, run `npm run db:migrate:undo` or restore from the pre-migration snapshot.

## Data Cleanup & Archival
- Records older than 2 years are moved to the `archive_db`.
- Script: `/scripts/db-archiver.sh`.
- Run frequency: Monthly on the first Sunday.

## Connection Pool Management
- Maximum connections per service should be capped at 80% of total DB capacity.
- Monitor `pg_stat_activity` for connection leaks.
- Adjust pool size in application config: `DB_POOL_MAX=20`.
