# Database Primary Failure Runbook

## Overview
This runbook covers the procedure for recovering from a database primary instance failure.

| | |
|---|---|
| **Severity** | Critical |
| **RTO** | 15 minutes |
| **RPO** | 5 minutes |
| **RTO for this scenario** | 2 minutes (automatic) |

## Prerequisites

- [ ] AWS console access
- [ ] RDS permissions
- [ ] Database credentials
- [ ] Access to monitoring tools
- [ ] On-call DBA contact information

## Pre-Failure Indicators

Before a complete failure, watch for these warning signs:
- Increased connection latency
- Elevated CPU utilization (>90%)
- Replication lag increasing
- Disk space warnings
- Multiple health check failures

## Automatic Failover Process

RDS Multi-AZ automatically handles failover. The process is:

```
1. Health Check Failure (30 seconds)
   ↓
2. DNS Endpoint Update (1-2 minutes)
   ↓
3. Standby Promotion
   ↓
4. Application Reconnection
```

### Step 1: Verify Automatic Failover Started

```bash
# Check RDS instance status
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].{Status:DBInstanceStatus,Failover:FailoverInProgress}'
```

Expected: `FailoverInProgress: true`

### Step 2: Monitor Failover Progress

```bash
# Watch instance status
watch -n 10 "aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].DBInstanceStatus'"
```

Typical failover time: **1-2 minutes**

### Step 3: Verify New Primary

Once failover completes:

```bash
# Check new primary endpoint
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].Endpoint.Address'

# Verify Multi-AZ status
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].MultiAZ'
```

### Step 4: Verify Application Connectivity

```bash
# Test database connection from application
PGPASSWORD=$DB_PASSWORD psql \
    -h $DB_ENDPOINT \
    -U $DB_USER \
    -d $DB_NAME \
    -c "SELECT 1;"

# Check application logs
tail -f /var/log/application/app.log | grep -i "database\|connection"
```

### Step 5: Create New Standby

After failover, AWS automatically creates a new standby. Verify:

```bash
# Check standby availability zone
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].SecondaryAvailabilityZone'
```

## Manual Failover (If Required)

If automatic failover doesn't trigger and manual intervention is needed:

### Step 1: Assess Situation

```bash
# Check current instance status
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].*'
```

### Step 2: Trigger Manual Failover

```bash
# Reboot with failover
aws rds reboot-db-instance \
    --db-instance-identifier parts-finder-db \
    --force-failover
```

### Step 3: Confirm Failover

```bash
# Wait and verify
sleep 120
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].{Status:DBInstanceStatus,AZ:AvailabilityZone}'
```

## Post-Failover Steps

### Step 1: Update Documentation

Record the failover event:

```bash
# Run failover event logging script
./scripts/log-failover-event.sh \
    --event-id "$(date +%Y%m%d-%H%M%S)" \
    --component database \
    --trigger-type automatic \
    --duration-seconds 120
```

### Step 2: Verify Replication

```bash
# Check replication status
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].Status'
```

### Step 3: Monitor for Issues

```bash
# Monitor CloudWatch metrics
aws cloudwatch get-metric-statistics \
    --namespace AWS/RDS \
    --metric-name DatabaseConnections \
    --dimensions Name=DBInstanceIdentifier,Value=parts-finder-db \
    --start-time "$(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ)" \
    --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --period 300 \
    --statistics Average
```

### Step 4: Notify Stakeholders

```bash
# Send notification
./scripts/monitoring/alert-on-failure.sh \
    --severity info \
    --message "Database failover completed successfully. Duration: ~120 seconds."
```

## Rollback Procedure

If issues are detected after failover and you need to failback to the original primary:

### Step 1: Assess Issues

```bash
# Check for errors
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --query 'DBInstances[0].{Status:DBInstanceStatus,Errors:DBInstanceStatusInfo[]}'
```

### Step 2: Restore from Snapshot (if needed)

If the original primary is corrupted:

```bash
# Get latest snapshot
SNAPSHOT=$(aws rds describe-db-snapshots \
    --db-instance-identifier parts-finder-db \
    --query 'DBSnapshots[0].DBSnapshotIdentifier' \
    --output text)

# Restore to new instance
aws rds restore-db-instance-from-db-snapshot \
    --db-instance-id parts-finder-db-new \
    --db-snapshot-identifier $SNAPSHOT \
    --db-instance-class db.r6g.2xlarge \
    --multi-az true
```

### Step 3: Swap Endpoints

After restoration, update DNS or application configuration to point to the new instance.

## Success Criteria

- [ ] Failover completed within RTO (2 minutes)
- [ ] No data loss (RPO: 0 minutes)
- [ ] Applications reconnecting successfully
- [ ] Replication healthy
- [ ] Monitoring shows normal metrics

## Contact Information

| Role | Contact |
|------|---------|
| Primary On-Call DBA | See PagerDuty |
| Secondary On-Call | See PagerDuty |
| Platform Team Lead | See Team Directory |
| AWS Support | Enterprise Support Portal |

## Related Runbooks

- [Database Complete Loss](database-complete-loss.md)
- [Point-in-Time Recovery](pitr-recovery.md)
- [Region Failure](region-failure.md)
