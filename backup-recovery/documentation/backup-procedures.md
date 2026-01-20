# Backup Procedures Documentation

## Overview
This document describes the standard backup procedures for the Parts Business Finder platform.

## Backup Schedule

| Backup Type | Frequency | Time | Retention |
|-------------|-----------|------|-----------|
| Full Database | Daily | 2 AM UTC | 30 days |
| Incremental | Every 6 hours | 0, 6, 12, 18 UTC | 7 days |
| WAL Archives | Every 5 minutes | Continuous | 7 days |
| Weekly Snapshot | Weekly | Sunday 4 AM UTC | 90 days |
| Monthly Snapshot | Monthly | 1st day 5 AM UTC | 1 year |

## Backup Types

### Full Database Backup
- Complete database dump using pg_dump
- Custom format for efficient restore
- Compressed with gzip
- Encrypted with AES-256-CBC
- Stored in S3 with versioning

**Command:**
```bash
./scripts/backup/full-backup.sh
```

**Location:** `s3://parts-finder-backups/full/`

### Incremental Backup
- Captures changes since last full backup
- Uses PostgreSQL's logical replication
- Smaller size than full backup
- Faster to create and restore

**Command:**
```bash
./scripts/backup/incremental-backup.sh
```

**Location:** `s3://parts-finder-backups/incremental/`

### WAL Archiving
- Continuous archiving of write-ahead logs
- Enables point-in-time recovery
- 5-minute granularity
- Required for PITR

**Configuration:**
```yaml
wal:
  archive_interval: 300  # 5 minutes
  retention_days: 7
  s3_path: s3://parts-finder-backups/wal/
```

## Backup Verification

### Automated Validation
Each backup undergoes automatic validation:
1. File size verification
2. Checksum validation (MD5, SHA256)
3. Encryption verification
4. Compression verification
5. Restore test (weekly)

### Manual Validation
Monthly restore tests are performed:
1. Restore to isolated test database
2. Verify table structures
3. Validate data integrity
4. Test query performance
5. Document results

## Backup Monitoring

### Metrics Collected
- Backup duration
- Backup size
- Success/failure rate
- Storage utilization
- Restore test results

### Alerts
- Backup failure: Immediate (PagerDuty)
- Backup duration > 15 min: Warning
- Storage > 80%: Warning
- Restore test failure: Critical

## Backup Retention

### Retention Policy
- Full backups: 30 days
- Incremental backups: 7 days
- WAL archives: 7 days
- Weekly snapshots: 90 days
- Monthly snapshots: 1 year
- Annual snapshots: 7 years

### Cleanup Process
Old backups are automatically cleaned up:
1. Daily cleanup job runs at 3 AM UTC
2. Deletes expired backups
3. Updates metadata
4. Sends cleanup report

## Cross-Region Replication

### Configuration
All backups are replicated to secondary region (us-west-2):
- Replication lag: < 15 minutes
- Encryption: KMS in secondary region
- Storage class: Standard-IA

### Failover to Secondary
If primary region fails:
1. Use backups from secondary region
2. Restore to new RDS instance
3. Update DNS to point to secondary

## Emergency Backup Procedures

### Manual Backup
If automated backup fails:

```bash
# Trigger manual backup
./scripts/backup/full-backup.sh --manual

# Or use pg_dump directly
pg_dump -h $DB_ENDPOINT \
    -U $DB_USER \
    -d $DB_NAME \
    -Fc \
    -Z 9 \
    -f /tmp/emergency_backup.dump

# Upload to S3
aws s3 cp /tmp/emergency_backup.dump \
    s3://parts-finder-backups/emergency/
```

### Force Backup
For critical situations:

```bash
./scripts/backup/full-backup.sh --force
```

## Recovery Procedures

### Point-in-Time Recovery
```bash
./scripts/recovery/pitr-recovery.sh \
    --target-time "2024-01-15 14:30:00" \
    --target-database parts_finder_pitr
```

### Full Restore
```bash
./scripts/recovery/restore-from-backup.sh \
    --backup-id BACKUP-FULL-20240115_020000-xxxx
```

### Failover
```bash
./scripts/recovery/failover.sh --component database
```

## Compliance

### Audit Requirements
- All backups logged in `backup_metadata` table
- Validation results stored
- DR drills documented
- Annual compliance review

### Data Retention
- Transaction logs: 7 days
- Full backups: 30 days
- Configurations: Indefinite
- Audit logs: 7 years

## Troubleshooting

### Common Issues

#### Backup Fails with Connection Error
1. Check RDS status
2. Verify credentials
3. Check network connectivity
4. Review security group rules

#### Backup Size Unexpectedly Large
1. Check for data growth
2. Verify cleanup jobs running
3. Review schema changes
4. Check forbloated tables

#### Restore Fails
1. Verify backup file exists
2. Check encryption key
3. Validate checksum
4. Check disk space

### Getting Help
- DBA On-Call: See PagerDuty
- AWS Support: Enterprise Portal
- Documentation: /docs
