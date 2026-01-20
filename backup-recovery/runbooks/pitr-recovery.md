# Point-in-Time Recovery Runbook

## Overview
This runbook covers the procedure for performing point-in-time recovery (PITR) to recover data to a specific point in time.

| | |
|---|---|
| **Severity** | High |
| **RTO** | 15 minutes |
| **PITR Window** | 7 days |
| **Granularity** | 5 minutes |

## When to Use This Runbook

Use PITR when:
- Data corruption detected at a specific time
- Accidental data deletion
- Failed database migration that corrupted data
- Need to recover to just before a problematic change

## Prerequisites

- [ ] Backup metadata access
- [ ] Database credentials
- [ ] Target recovery time identified
- [ ] Stakeholder approval (if production data)
- [ ] Test environment prepared

## PITR Process

### Step 1: Identify Recovery Target

```bash
# Check available recovery points
./scripts/monitoring/list-recovery-points.sh --database parts_finder

# Get backup timeline
psql -c "
SELECT 
    backup_id,
    backup_type,
    start_time,
    end_time,
    status
FROM backup_metadata
WHERE backup_type IN ('full', 'wal')
  AND status = 'success'
  AND start_time > NOW() - INTERVAL '7 days'
ORDER BY start_time DESC
LIMIT 20;
"
```

### Step 2: Assess Impact

```
Impact Assessment:
- What time did the issue occur?
- What data was affected?
- What is the business impact?
- How many users are affected?
- What is the RTO/RPO impact?
```

### Step 3: Get Approval

For production recovery, get approval from:
- [ ] Database Admin Lead
- [ ] Application Owner
- [ ] Security Team (if sensitive data)

### Step 4: Execute PITR

```bash
# Execute point-in-time recovery
./scripts/recovery/pitr-recovery.sh \
    --target-time "2024-01-15 14:30:00" \
    --target-database parts_finder_pitr_test \
    --execution-type manual
```

### Step 5: Verify Restored Data

```bash
# Connect to recovered database
psql -h $RESTORED_ENDPOINT -U db_admin -d parts_finder_pitr_test

# Check for the affected data
SELECT COUNT(*) FROM affected_table;
SELECT * FROM affected_table WHERE created_at > '2024-01-15 14:00:00';

# Verify data integrity
./scripts/validation/verify-data-integrity.sh --database parts_finder_pitr_test
```

### Step 6: Export or Copy Data

If the data is correct, export the affected records:

```bash
# Export affected data
pg_dump -h $RESTORED_ENDPOINT \
    -U db_admin \
    -d parts_finder_pitr_test \
    -t affected_table \
    --data-only \
    --format=plain \
    > /tmp/affected_data.sql

# Import to production
psql -h $PRODUCTION_ENDPOINT \
    -U db_admin \
    -d parts_finder \
    -f /tmp/affected_data.sql
```

### Step 7: Clean Up

```bash
# Drop test database
psql -h $PRODUCTION_ENDPOINT \
    -U db_admin \
    -d parts_finder \
    -c "DROP DATABASE parts_finder_pitr_test;"

# Clean up temporary files
rm -f /tmp/affected_data.sql
```

## Automated PITR (RDS)

For RDS, use the native PITR feature:

```bash
# Get latest restorable time
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].LatestRestorableTime'

# Restore to point in time
aws rds restore-db-instance-to-point-in-time \
    --source-db-instance-identifier parts-finder-db \
    --target-db-instance-identifier parts-finder-db-pitr \
    --restore-time 2024-01-15T14:30:00Z \
    --use-latest-restorable-time false \
    --db-instance-class db.r6g.2xlarge \
    --storage-type gp3
```

## PITR via Backup Files

For self-managed PostgreSQL:

```bash
# Step 1: Find base backup
BACKUP_ID=$(psql -t -c "SELECT backup_id FROM backup_metadata 
    WHERE backup_type='full' AND status='success' 
    AND end_time <= '2024-01-15 14:30:00' 
    ORDER BY end_time DESC LIMIT 1;" | tr -d ' ')

# Step 2: Download and restore base backup
aws s3 cp s3://backups/full/$BACKUP_ID.sql.gz.enc /tmp/
openssl enc -d -aes-256-cbc -pbkdf2 -pass pass:$KEY -in /tmp/$BACKUP_ID.sql.gz.enc | gunzip | psql -d parts_finder_pitr

# Step 3: Apply WAL logs
# Configure recovery.conf to replay WAL to target time
```

## Verification Checklist

- [ ] Database restores successfully
- [ ] All tables present
- [ ] Row counts verified
- [ ] Foreign key relationships intact
- [ ] Indexes created
- [ ] Triggers enabled
- [ ] Application can connect
- [ ] Query performance acceptable

## Post-PITR Steps

1. Document recovery in recovery_procedures table
2. Update monitoring dashboards
3. Notify stakeholders of completion
4. Schedule post-incident review if needed

## Rollback

If recovery failed or data is incorrect:

```bash
# Drop failed recovery database
psql -c "DROP DATABASE IF EXISTS parts_finder_pitr_test;"

# Re-run PITR with corrected parameters
./scripts/recovery/pitr-recovery.sh --target-time NEW_TIME ...
```

## Success Criteria

- [ ] Target time accurately recovered
- [ ] Data integrity verified
- [ ] No missing records
- [ ] Performance acceptable
- [ ] Documentation complete

## Contact Information

| Role | Contact |
|------|---------|
| DBA On-Call | See PagerDuty |
| Data Team Lead | See Team Directory |

## Related Documentation

- [Database Complete Loss](database-complete-loss.md)
- [Data Corruption Recovery](data-corruption.md)
- [Backup Validation Procedures](../documentation/backup-procedures.md)
