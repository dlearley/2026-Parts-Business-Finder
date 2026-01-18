---
title: Backup Verification Procedures
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Backup Verification Procedures

## Automated Backup Validation Steps
- Each backup job should emit a "Success" metric to Prometheus.
- Alert if `backup_last_success_timestamp` > 26 hours.

## Restore Testing Schedule
- **Database**: Full restore test every 1st of the month in the `staging-restore` environment.
- **Config/Secrets**: Quarterly review of Vault/Secrets Manager backups.

## Backup Completeness Verification
- Compare the row count of critical tables in the backup vs production (at the time of backup).
- Script: `/scripts/verify-backup-counts.sh`.

## Backup Integrity Validation
- Run `pg_checksums` (for Postgres) or equivalent tools.
- Perform a trial restore and run application smoke tests against the restored data.
