# Backup Procedures Runbook

## Overview

This runbook describes backup procedures and verification for the Parts Business Finder platform.

## Backup Schedule

### Database Backups

| Type | Frequency | Retention | Location |
|------|-----------|-----------|----------|
| Automated Snapshots | Hourly | 7 days | RDS (same region) |
| Daily Full Backup | Daily 02:00 UTC | 30 days | S3 + Cross-region |
| Weekly Archive | Sunday 03:00 UTC | 90 days | S3 Glacier |
| Monthly Archive | 1st of month | 1 year | S3 Glacier Deep Archive |

### Application Backups

| Item | Method | Frequency | Location |
|------|--------|-----------|----------|
| Configuration | Git | Every commit | GitHub |
| Secrets | Vault backup | Daily | Encrypted S3 |
| Kubernetes state | Velero | Hourly | S3 |
| Audit logs | Automatic | Real-time | CloudWatch + S3 |

## Manual Backup Procedures

### Create Manual Database Backup

```bash
# Create RDS snapshot
./scripts/backup/backup-database.sh production --type full

# Verify backup created
aws rds describe-db-snapshots \
    --db-instance-identifier parts-finder-primary \
    --query 'sort_by(DBSnapshots,&SnapshotCreateTime)[-1]'
```

### Export Database to S3

```bash
# Export for long-term storage
./scripts/backup/export-database.sh production

# Verify export
aws s3 ls s3://parts-finder-backups/database/production/
```

### Backup Kubernetes State

```bash
# Create Velero backup
velero backup create parts-finder-$(date +%Y%m%d) \
    --include-namespaces production,staging

# Verify backup
velero backup describe parts-finder-$(date +%Y%m%d)
```

## Backup Verification

### Weekly Verification Tasks

1. **Verify Backup Exists**
```bash
# Check RDS snapshots
aws rds describe-db-snapshots \
    --db-instance-identifier parts-finder-primary \
    --query 'DBSnapshots[*].[DBSnapshotIdentifier,Status,SnapshotCreateTime]'

# Check S3 backups
aws s3 ls s3://parts-finder-backups/database/ --recursive | tail -10
```

2. **Test Restore to Staging**
```bash
# Restore latest backup to test instance
./scripts/backup/test-restore.sh production

# Verify data integrity
./scripts/database/validate-data.sh test-restore
```

3. **Document Results**
- Record backup verification in ops log
- Note any issues found
- Update if retention policy needs adjustment

### Monthly Verification Tasks

1. **Full Restore Test**
   - Restore complete database to test environment
   - Verify all tables and data
   - Test application connectivity
   - Measure restore time (verify RTO)

2. **Cross-Region Backup Test**
   - Verify backups exist in secondary region
   - Test restore from secondary region backup
   - Document RPO (time since last backup)

## Backup Retention

### Automatic Cleanup

```bash
# Run cleanup script (scheduled via cron)
./scripts/backup/cleanup-old-backups.sh

# Manual cleanup if needed
aws rds delete-db-snapshot --db-snapshot-identifier <old-snapshot-id>
```

### Retention Exceptions

- Keep backups before major releases for 90 days
- Keep backups before data migrations for 180 days
- Keep end-of-quarter backups for 1 year

## Encryption

All backups are encrypted:

- **At Rest**: AES-256 via AWS KMS
- **In Transit**: TLS 1.3
- **Key Rotation**: Automatic annual rotation

### Key Management

```bash
# Check encryption key
aws kms describe-key --key-id alias/parts-finder-backup

# Verify key policy
aws kms get-key-policy --key-id alias/parts-finder-backup --policy-name default
```

## Monitoring Backup Health

### Alerts

- `BackupFailed`: Automated backup job failed
- `BackupMissing`: Expected backup not found
- `BackupOld`: No backup in last 24 hours

### Dashboard

Grafana dashboard shows:
- Last successful backup time
- Backup size trends
- Restore test results
- Backup job status

## Troubleshooting

### Backup Job Failed

1. Check CloudWatch logs for backup job
2. Verify IAM permissions
3. Check available storage
4. Re-run manually if needed

### Backup Corrupted

1. Verify with integrity check
2. If corrupted, use previous backup
3. Investigate root cause
4. Report to team

### Restore Failed

1. Check error message
2. Verify backup file exists and is accessible
3. Check target instance has sufficient storage
4. Try different backup if available

## Related Documents

- [Database Recovery](database-recovery.md)
- [Disaster Recovery Plan](../disaster-recovery/README.md)
