# Region Failure Runbook

## Overview
This runbook covers the procedure for handling a complete region failure and failing over to the secondary region.

| | |
|---|---|
| **Severity** | Critical |
| **RTO** | 60 minutes |
| **RPO** | 10 minutes |
| **Target RTO** | 15 minutes |

## When to Use This Runbook

Use this runbook when:
- Primary region (us-east-1) is completely unavailable
- Multi-AZ failover has failed
- Natural disaster or widespread infrastructure failure
- Region-wide service disruption

## Prerequisites

- [ ] AWS console access (secondary region)
- [ ] Route 53 access
- [ ] Database credentials
- [ ] S3 access
- [ ] Communication plan activated
- [ ] Executive approval for DR activation

## Pre-Failure Indicators

Monitor these signs for early warning:
- All availability zones showing unhealthy
- API gateway errors across all regions
- DNS resolution issues
- Complete network isolation
- AWS Service Health Dashboard showing regional issues

## DR Activation Procedure

### Phase 1: Detection and Assessment (0-5 minutes)

#### Step 1: Confirm Primary Region Failure

```bash
# Check primary region status
aws ec2 describe-region-status \
    --region us-east-1

# Check RDS in primary region (may fail)
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --region us-east-1

# Check AWS Health Dashboard
aws health describe-events \
    --filter "region=us-east-1,service=RDS"
```

#### Step 2: Check Secondary Region Health

```bash
# Verify secondary region is available
aws ec2 describe-region-status \
    --region us-west-2

# Check secondary RDS (if pre-provisioned)
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db-dr \
    --region us-west-2
```

#### Step 3: Assess Impact

```
Impact Assessment Checklist:
- [ ] All API endpoints unreachable
- [ ] Database connections failed
- [ ] Cache unavailable
- [ ] File storage inaccessible
- [ ] Monitoring down
```

### Phase 2: DR Activation (5-15 minutes)

#### Step 4: Activate Secondary Region Database

If using RDS cross-region read replica:

```bash
# Promote read replica to standalone instance
aws rds promote-read-replica \
    --db-instance-identifier parts-finder-db-replica \
    --region us-west-2 \
    --backup-retention-period 30 \
    --preferred-backup-window "03:00-04:00"
```

Wait for promotion to complete (5-10 minutes):

```bash
# Monitor promotion progress
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db-dr \
    --region us-west-2 \
    --query 'DBInstances[0].{Status:DBInstanceStatus,Progress:PercentProgress}'
```

#### Step 5: Restore from Backup (if needed)

If pre-provisioned replica is not available or outdated:

```bash
# Get latest backup from S3
aws s3 ls s3://parts-finder-backups/full/ --recursive | sort | tail -1

# Restore RDS from snapshot
aws rds restore-db-instance-from-db-snapshot \
    --db-instance-identifier parts-finder-db-dr \
    --db-snapshot-identifier latest-snapshot-arn \
    --db-instance-class db.r6g.2xlarge \
    --allocated-storage 500 \
    --multi-az false \
    --region us-west-2
```

#### Step 6: Update Route 53 DNS

```bash
# Get Route 53 hosted zone
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones \
    --query 'HostedZones[0].Id' \
    --output text)

# Update DNS to point to secondary region
aws route53 change-resource-record-sets \
    --hosted-zone-id $HOSTED_ZONE_ID \
    --change-batch '{
      "Changes": [{
        "Action": "UPSERT",
        "ResourceRecordSet": {
          "Name": "api.parts-finder.com",
          "Type": "CNAME",
          "TTL": 60,
          "ResourceRecords": [{ "Value": "parts-finder-dr.${RANDOM}.us-west-2.elb.amazonaws.com" }]
        }
      }]
    }'
```

### Phase 3: Application Recovery (15-30 minutes)

#### Step 7: Update Application Configuration

Update environment variables in the secondary region:

```bash
# Update secrets in secondary region
aws secretsmanager update-secret \
    --secret-id "parts-finder/dr/db-credentials" \
    --secret-string "$(cat /tmp/dr-credentials.json)" \
    --region us-west-2

# Update SSM parameters
aws ssm put-parameter \
    --name "/parts-finder/prod/db/endpoint" \
    --value "parts-finder-dr.xxxx.us-west-2.rds.amazonaws.com" \
    --overwrite \
    --region us-west-2
```

#### Step 8: Scale Up Application

```bash
# Update Auto Scaling groups
aws autoscaling update-auto-scaling-group \
    --auto-scaling-group-name parts-finder-api-asg \
    --min-size 4 \
    --desired-capacity 6 \
    --region us-west-2

# Verify instances are running
aws ec2 describe-instances \
    --filters "Name=tag:Name,Values=parts-finder-api" \
    --region us-west-2 \
    --query 'Reservations[].Instances[].{ID:InstanceId,State:State.Name}'
```

#### Step 9: Verify Cache Layer

```bash
# Check ElastiCache cluster
aws elasticache describeusters \
    ---cache-clcache-cluster-id parts-finder-cache \
    --region us-west-2 \
    --query 'CacheClusters[0].{Status:CacheClusterStatus,Nodes:NumCacheNodes}'
```

### Phase 4: Validation (30-45 minutes)

#### Step 10: Run Health Checks

```bash
# Test database connectivity
PGPASSWORD=$DB_PASSWORD psql \
    -h $DB_ENDPOINT \
    -p 5432 \
    -U db_admin \
    -d parts_finder \
    -c "SELECT COUNT(*) FROM users;"

# Test API endpoints
curl -s -o /dev/null -w "%{http_code}" https://api.parts-finder.com/health

# Test critical functionality
./scripts/tests/dr-smoke-test.sh --region us-west-2
```

#### Step 11: Verify Data Integrity

```bash
# Check record counts
PGPASSWORD=$DB_PASSWORD psql \
    -h $DB_ENDPOINT \
    -U db_admin \
    -d parts_finder \
    -c "
    SELECT 'Users' as table_name, COUNT(*) as count FROM users
    UNION ALL
    SELECT 'Companies', COUNT(*) FROM companies
    UNION ALL
    SELECT 'Deals', COUNT(*) FROM deals;
    "
```

### Phase 5: Communication (45-60 minutes)

#### Step 12: Stakeholder Communication

```bash
# Send status update
./scripts/notification/send-status-update.sh \
    --status "recovered" \
    --rto-minutes 45 \
    --rpo-minutes 8 \
    --message "DR failover completed successfully. Service restored."
```

#### Step 13: Document Timeline

Record all actions and timestamps:

```bash
./scripts/dr-log.sh --action "region-failover-complete" \
    --duration 2700 \
    --status "success"
```

## Rollback Procedure (Return to Primary)

Once primary region is restored:

### Step 1: Verify Primary Region Recovery

```bash
# Confirm primary region is healthy
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --region us-east-1

# Verify replication status
aws rds describe-db-instances \
    --db-instance-identifier parts-finder-db \
    --region us-east-1 \
    --query 'DBInstances[0].{Status:DBInstanceStatus,MultiAZ:MultiAZ}'
```

### Step 2: Plan Migration Back

1. Sync any data written to DR region
2. Coordinate maintenance window
3. Notify stakeholders of planned migration

### Step 3: Failback Process

```bash
# Stop writes to DR region
./scripts/maintenance/enable-read-only.sh --region us-west-2

# Sync final changes
./scripts/maintenance/sync-final-data.sh

# Failback to primary
./scripts/dr/failback-to-primary.sh
```

## Success Criteria

- [ ] Database restored and accessible (<15 minutes)
- [ ] DNS updated and propagating (<5 minutes)
- [ ] Application instances running (<10 minutes)
- [ ] All health checks passing
- [ ] No data loss (within RPO target)
- [ ] Stakeholders notified
- [ ] Monitoring active

## Communication Templates

### Initial DR Activation
```
Subject: [CRITICAL] DR Activation Initiated - Region Failure

DR failover has been initiated due to primary region (us-east-1) failure.

Current Status: Activating secondary region
Estimated Recovery: 15-30 minutes
RPO: <10 minutes (last backup: [timestamp])

Team is actively working on recovery.
Updates will follow.
```

### Recovery Complete
```
Subject: [RESOLVED] Service Restored - DR Failover Complete

Service has been restored through disaster recovery procedures.

Recovery Time: [X] minutes
Data Loss: [None/<X> minutes]
Secondary Region: us-west-2

Post-incident review will be scheduled.
Thank you for your patience.
```

## Contact Information

| Role | Contact |
|------|---------|
| Incident Commander | See PagerDuty |
| Platform Team Lead | See Team Directory |
| AWS Support | Enterprise Support |
| Executive On-Call | See Escalation Matrix |

## Related Documentation

- [Database Primary Failure](database-primary-failure.md)
- [Point-in-Time Recovery](pitr-recovery.md)
- [Business Continuity Plan](../documentation/business-continuity.md)
- [Communication Plan](../documentation/communication-plan.md)
