# Database Recovery Runbook

## Overview

This runbook describes procedures for recovering the Parts Business Finder database from various failure scenarios.

## Recovery Scenarios

| Scenario | RTO Target | RPO Target | Procedure |
|----------|------------|------------|-----------|
| Corrupted data | 30 min | 1 hour | Point-in-time recovery |
| Accidental deletion | 30 min | 1 hour | Restore from backup |
| Database unavailable | 5 min | N/A | Failover to replica |
| Complete data loss | 30 min | 1 hour | Full restore from backup |

## Prerequisites

- [ ] AWS CLI configured with appropriate permissions
- [ ] Access to RDS console
- [ ] Access to backup storage (S3)
- [ ] Database credentials in secrets manager
- [ ] Monitoring dashboards open

## Procedure 1: Failover to Read Replica

**Use when**: Primary database is unavailable but data is intact.

### Step 1: Verify Replica Status

```bash
# Check replica lag
aws rds describe-db-instances --db-instance-identifier parts-finder-replica \
  --query 'DBInstances[0].StatusInfos'

# Verify replica is in sync
./scripts/database/check-replication-lag.sh production
```

### Step 2: Promote Read Replica

```bash
# Promote replica to primary
aws rds promote-read-replica --db-instance-identifier parts-finder-replica

# Monitor promotion status
watch -n 10 'aws rds describe-db-instances --db-instance-identifier parts-finder-replica --query "DBInstances[0].DBInstanceStatus"'
```

**Duration**: 5-10 minutes

### Step 3: Update Application Configuration

```bash
# Update connection string to new primary
./scripts/database/update-endpoint.sh production parts-finder-replica.xxxxx.us-east-1.rds.amazonaws.com

# Or update via Kubernetes secret
kubectl patch secret database-credentials -n production -p '{"stringData":{"host":"new-endpoint"}}'

# Restart application to pick up new connection
kubectl rollout restart deployment/parts-api -n production
```

### Step 4: Verify Application Connectivity

```bash
# Check database connectivity
./scripts/database/test-connection.sh production

# Check application health
curl -s https://api.parts-finder.com/health | jq .

# Monitor for errors
kubectl logs -l app=parts-api -n production --tail=100 | grep -i "database\|connection"
```

### Step 5: Create New Replica

```bash
# Create new read replica from promoted primary
aws rds create-db-instance-read-replica \
  --db-instance-identifier parts-finder-replica-new \
  --source-db-instance-identifier parts-finder-replica \
  --db-instance-class db.r6g.xlarge
```

---

## Procedure 2: Point-in-Time Recovery

**Use when**: Data corruption detected, need to recover to specific point.

### Step 1: Identify Recovery Target

```bash
# Determine when corruption occurred
# Check audit logs for unexpected changes
./scripts/database/query-audit-log.sh production "last 4 hours"

# Identify last known good state
# Recovery target should be just before corruption
RECOVERY_TIME="2026-01-30T10:00:00Z"
```

### Step 2: Create Point-in-Time Recovery Instance

```bash
# Create new instance from backup
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier parts-finder-primary \
  --target-db-instance-identifier parts-finder-recovery \
  --restore-time $RECOVERY_TIME \
  --db-instance-class db.r6g.xlarge \
  --vpc-security-group-ids sg-xxxxxxxx \
  --db-subnet-group-name parts-finder-subnet-group

# Monitor creation progress
watch -n 30 'aws rds describe-db-instances --db-instance-identifier parts-finder-recovery --query "DBInstances[0].DBInstanceStatus"'
```

**Duration**: 15-30 minutes depending on database size

### Step 3: Verify Recovered Data

```bash
# Connect to recovery instance
psql -h parts-finder-recovery.xxxxx.rds.amazonaws.com -U admin -d parts_finder

# Run data validation queries
./scripts/database/validate-data.sh recovery

# Compare key metrics
./scripts/database/compare-instances.sh production recovery
```

### Step 4: Switch Traffic to Recovered Instance

```bash
# Stop writes to corrupted instance
kubectl scale deployment/parts-api -n production --replicas=0

# Update endpoint to recovery instance
./scripts/database/update-endpoint.sh production parts-finder-recovery.xxxxx.rds.amazonaws.com

# Restart application
kubectl scale deployment/parts-api -n production --replicas=5
```

### Step 5: Clean Up

```bash
# After verification, delete old corrupted instance
aws rds delete-db-instance --db-instance-identifier parts-finder-primary --skip-final-snapshot

# Rename recovery instance to primary
aws rds modify-db-instance --db-instance-identifier parts-finder-recovery \
  --new-db-instance-identifier parts-finder-primary --apply-immediately
```

---

## Procedure 3: Full Restore from Backup

**Use when**: Complete data loss, no replica available.

### Step 1: Identify Latest Backup

```bash
# List available automated backups
aws rds describe-db-instance-automated-backups \
  --db-instance-identifier parts-finder-primary

# List available snapshots
aws rds describe-db-snapshots \
  --db-instance-identifier parts-finder-primary \
  --query 'DBSnapshots[*].[DBSnapshotIdentifier,SnapshotCreateTime]' \
  --output table

# Select most recent snapshot
SNAPSHOT_ID="rds:parts-finder-primary-2026-01-30-00-00"
```

### Step 2: Restore from Snapshot

```bash
# Restore database from snapshot
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier parts-finder-restored \
  --db-snapshot-identifier $SNAPSHOT_ID \
  --db-instance-class db.r6g.xlarge \
  --vpc-security-group-ids sg-xxxxxxxx \
  --db-subnet-group-name parts-finder-subnet-group

# Monitor restoration
watch -n 30 'aws rds describe-db-instances --db-instance-identifier parts-finder-restored --query "DBInstances[0].DBInstanceStatus"'
```

**Duration**: 15-45 minutes depending on database size

### Step 3: Apply Transaction Logs (if available)

```bash
# If using external WAL archiving, apply logs to minimize data loss
./scripts/database/apply-wal-logs.sh parts-finder-restored $SNAPSHOT_TIME now
```

### Step 4: Verify Restored Data

```bash
# Connect and verify
psql -h parts-finder-restored.xxxxx.rds.amazonaws.com -U admin -d parts_finder

# Run validation
./scripts/database/validate-data.sh restored

# Check data completeness
./scripts/database/check-data-integrity.sh restored
```

### Step 5: Switch Application to Restored Database

```bash
# Update application configuration
./scripts/database/update-endpoint.sh production parts-finder-restored.xxxxx.rds.amazonaws.com

# Restart application
kubectl rollout restart deployment/parts-api -n production

# Verify connectivity
curl -s https://api.parts-finder.com/health | jq .
```

---

## Procedure 4: Recovery from S3 Backup (External Backup)

**Use when**: RDS backups unavailable, using external backup system.

### Step 1: Download Backup from S3

```bash
# List available backups
aws s3 ls s3://parts-finder-backups/database/ --recursive

# Download latest backup
aws s3 cp s3://parts-finder-backups/database/parts-finder-2026-01-30.sql.gz ./

# Decrypt if encrypted
gpg --decrypt parts-finder-2026-01-30.sql.gz.gpg > parts-finder-2026-01-30.sql.gz

# Decompress
gunzip parts-finder-2026-01-30.sql.gz
```

### Step 2: Create New Database Instance

```bash
# Create empty RDS instance
aws rds create-db-instance \
  --db-instance-identifier parts-finder-new \
  --db-instance-class db.r6g.xlarge \
  --engine postgres \
  --engine-version 15.4 \
  --master-username admin \
  --master-user-password $(aws secretsmanager get-secret-value --secret-id db-password --query SecretString --output text) \
  --allocated-storage 500 \
  --vpc-security-group-ids sg-xxxxxxxx \
  --db-subnet-group-name parts-finder-subnet-group

# Wait for instance to be available
aws rds wait db-instance-available --db-instance-identifier parts-finder-new
```

### Step 3: Restore Data

```bash
# Create database
psql -h parts-finder-new.xxxxx.rds.amazonaws.com -U admin -c "CREATE DATABASE parts_finder;"

# Restore from backup
psql -h parts-finder-new.xxxxx.rds.amazonaws.com -U admin -d parts_finder < parts-finder-2026-01-30.sql
```

### Step 4: Verify and Switch

Follow Steps 4-5 from Procedure 3.

---

## Data Validation Queries

```sql
-- Check table row counts
SELECT 
  schemaname,
  relname,
  n_live_tup
FROM pg_stat_user_tables
ORDER BY n_live_tup DESC;

-- Check for recent data
SELECT MAX(created_at) FROM parts;
SELECT MAX(created_at) FROM users;
SELECT MAX(created_at) FROM orders;

-- Verify referential integrity
SELECT COUNT(*) FROM order_items oi
LEFT JOIN orders o ON oi.order_id = o.id
WHERE o.id IS NULL;

-- Check index health
SELECT 
  indexrelname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;
```

## Verification Checklist

- [ ] Database instance available
- [ ] Application connected successfully
- [ ] Data integrity verified
- [ ] Row counts match expected
- [ ] Recent data present (within RPO)
- [ ] Performance acceptable
- [ ] Replication configured (if applicable)
- [ ] Backups resumed
- [ ] Monitoring active

## Troubleshooting

### Restore Taking Too Long

**Cause**: Large database size
**Resolution**: Use provisioned IOPS, larger instance class

### Connection Errors After Failover

**Cause**: DNS caching, connection pooling
**Resolution**:
```bash
# Restart connection pools
kubectl rollout restart deployment/parts-api -n production

# Clear DNS cache in application
kubectl exec -it <pod> -n production -- /bin/sh -c "echo 'flush cache' | nc localhost 53"
```

### Data Validation Failures

**Cause**: Backup may be corrupted or incomplete
**Resolution**: Try older backup, verify backup integrity before restore

## Related Runbooks

- [Region Failover](region-failover.md)
- [Incident Response](incident-response.md)
- [Backup Procedures](backup-procedures.md)
