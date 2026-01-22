# Database Cost Optimization Guide

## Overview

This guide provides comprehensive strategies for optimizing database costs in the Parts Business Finder platform. Database services typically account for 15-25% of total cloud costs, making them a significant optimization target.

## Table of Contents

1. [Database Services Overview](#database-services-overview)
2. [RDS Optimization](#rds-optimization)
3. [DynamoDB Optimization](#dynamodb-optimization)
4. [ElastiCache Optimization](#elasticache-optimization)
5. [Database Architecture Optimization](#database-architecture-optimization)
6. [Monitoring and Metrics](#monitoring-and-metrics)
7. [Automation Scripts](#automation-scripts)

---

## Database Services Overview

### Current Database Infrastructure

```
Primary Databases (RDS):
- PostgreSQL (production): db.r5.xlarge (2 instances, Multi-AZ)
- PostgreSQL (staging): db.r5.large (1 instance)
- PostgreSQL (dev): db.t3.medium (1 instance)

Cache (ElastiCache):
- Redis (production): cache.r5.large (1 node)
- Redis (staging): cache.t3.medium (1 node)

NoSQL (DynamoDB):
- User sessions: On-demand capacity
- Analytics: Provisioned capacity
```

### Cost Breakdown

| Service | Monthly Cost | Percentage |
|---------|-------------|------------|
| PostgreSQL Production | $1,200 | 40% |
| PostgreSQL Staging | $400 | 13% |
| PostgreSQL Dev | $100 | 3% |
| ElastiCache | $300 | 10% |
| DynamoDB | $500 | 17% |
| Backup/Storage | $500 | 17% |
| **Total** | **$3,000** | **100%** |

---

## RDS Optimization

### Instance Right-Sizing

#### Analysis Process

1. **Gather Metrics**
   ```bash
   # Get CPU utilization over 30 days
   aws cloudwatch get-metric-statistics \
     --namespace AWS/RDS \
     --metric-name CPUUtilization \
     --dimensions Name=DBInstanceIdentifier,Value=parts-finder-prod \
     --start-time $(date -u -d '30 days ago' +%Y-%m-%dT%H:%M:%S) \
     --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
     --period 3600 \
     --statistics Average,Maximum
   ```

2. **Check Connection Counts**
   ```bash
   aws cloudwatch get-metric-statistics \
     --namespace AWS/RDS \
     --metric-name DatabaseConnections \
     --dimensions Name=DBInstanceIdentifier,Value=parts-finder-prod \
     --start-time $(date -u -d '30 days ago' +%Y-%m-%dT%H:%M:%S) \
     --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
     --period 3600 \
     --statistics Average,Maximum
   ```

3. **Review Storage Usage**
   ```bash
   aws rds describe-db-instances \
     --db-instance-identifier parts-finder-prod \
     --query 'DBInstances[0].{AllocatedStorage:AllocatedStorage,StorageUsed:StorageUsed}'
   ```

#### Right-Sizing Guidelines

| Metric | Utilization | Action |
|--------|-------------|--------|
| CPU | < 40% | Consider downsizing |
| CPU | 40-75% | Appropriate |
| CPU | > 75% | Consider upgrading or scaling out |
| Memory | < 50% | Consider downsizing |
| Connections | < 20% of max | Consider downsizing |
| Storage | < 30% used | Reduce allocated storage |

#### Right-Sizing Examples

**Example 1: Production Database**
```
Current: db.r5.xlarge (4 vCPU, 32 GB RAM)
Avg CPU: 45%
Max CPU: 65%
Avg Connections: 80/600 (13%)
Storage: 500 GB / 1 TB (50%)

Recommendation: db.r5.large (2 vCPU, 16 GB RAM)
Monthly Cost: $353.00 → $176.50
Savings: $176.50/month (50%)
```

**Example 2: Development Database**
```
Current: db.t3.medium (2 vCPU, 4 GB RAM)
Avg CPU: 15%
Avg Connections: 5/200 (2.5%)

Recommendation: db.t3.small (1 vCPU, 2 GB RAM)
Monthly Cost: $29.00 → $15.00
Savings: $14.00/month (48%)
```

### Multi-AZ Optimization

Multi-AZ doubles the cost but provides high availability. Evaluate if it's necessary:

**When to Use Multi-AZ:**
- Production databases requiring < 5 minutes RPO
- Critical business functions
- 24/7 uptime requirement

**When Multi-AZ May Not Be Needed:**
- Development/testing databases
- Databases with infrequent access
- Data that can be recreated from backups

**Cost Comparison (db.r5.xlarge):**
```
Single-AZ: $353.00/month
Multi-AZ: $706.00/month
Difference: $353.00/month
```

**Alternative: Read Replicas**
```bash
# Create read replica for scaling reads
aws rds create-db-instance-read-replica \
  --db-instance-identifier parts-finder-prod-replica \
  --source-db-instance-identifier parts-finder-prod
```

Cost: $353.00/month (vs $706.00 for Multi-AZ)

### Reserved Instances

#### Purchase Strategy

1. **Determine Baseline**
   ```python
   # Calculate baseline from 90 days of data
   baseline_instances = min(
       hourly_instance_count
   )

   # Purchase 70-80% of baseline as RIs
   ri_quantity = int(baseline_instances * 0.75)
   ```

2. **Choose Term Length**

| Term | Savings | Break-even |
|------|---------|------------|
| 1-Year | 31% | ~7 months |
| 3-Year | 62% | ~14 months |

3. **Calculate Cost Impact**

```
Current (On-Demand): db.r5.xlarge @ $353.00/month
1-Year RI: $245.00/month
3-Year RI: $134.00/month

Monthly Savings (1-Year): $108.00 (31%)
Monthly Savings (3-Year): $219.00 (62%)
```

#### RI Purchase Recommendations

**Production Environment:**
```
Database: db.r5.xlarge (2 instances)
Purchase: 1-year RIs for both instances
Monthly Savings: $216.00
Upfront Cost: $2,940 (1-year term)
```

**Staging Environment:**
```
Database: db.r5.large (1 instance)
Purchase: 1-year RI
Monthly Savings: $54.00
Upfront Cost: $720 (1-year term)
```

### Storage Optimization

#### Storage Types

| Storage Type | Cost/GB | IOPS | Use Case |
|--------------|---------|------|----------|
| gp2 | $0.10 | Included (up to 3,000) | General purpose |
| gp3 | $0.08 | 3,000 base, up to 16,000 | Cost-optimized |
| io1 | $0.125 | Up to 80,000 | High I/O |
| io2 | $0.125 | Up to 256,000 | Critical I/O |

**Example: Migration to gp3**
```
Current: 1 TB gp2 @ $100/month
Recommended: 1 TB gp3 @ $80/month
Savings: $20/month (20%)
```

#### Automated Backups

```bash
# Configure backup retention
aws rds modify-db-instance \
  --db-instance-identifier parts-finder-prod \
  --backup-retention-period 7 \
  --preferred-backup-window 03:00-04:00
```

**Backup Cost Calculation:**
```
Storage: 500 GB
Retention: 7 days
Daily backup size: 100 GB (differential)

Storage cost: 500 GB × $0.10 = $50/month
Backup cost: 100 GB × 7 days × $0.10 = $70/month
Total: $120/month
```

**Optimization:**
- Reduce retention to 3 days: Save $40/month
- Use automated snapshots instead: Save $30/month

### Connection Pooling

Implement connection pooling to reduce RDS costs:

```python
# PgBouncer configuration
[databases]
parts_finder = host=parts-finder-prod.xxx.us-east-1.rds.amazonaws.com port=5432

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = md5
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 25
reserve_pool_size = 5
```

**Benefits:**
- Reduce RDS connection overhead
- Lower CPU utilization on RDS
- Potential to downsize RDS instance

---

## DynamoDB Optimization

### Capacity Mode Selection

#### On-Demand vs. Provisioned

| Mode | Use Case | Pricing |
|------|----------|---------|
| On-Demand | Unpredictable traffic, dev/test | $1.25/M RCUs, $0.25/M WCUs |
| Provisioned | Predictable traffic, production | $0.65/25 RCUs/hr, $0.13/25 WCUs/hr |

**Cost Comparison (1M reads/day, 500K writes/day):**

On-Demand:
```
Reads: 1,000,000 × $1.25/1,000,000 = $1.25/month
Writes: 500,000 × $0.25/1,000,000 = $0.13/month
Total: $1.38/month
```

Provisioned (at 50% utilization):
```
RCUs: (1,000,000 / 50%) / 3600 / 24 × $0.65 = $1.50/month
WCUs: (500,000 / 50%) / 3600 / 24 × $0.13 = $0.15/month
Total: $1.65/month
```

**Recommendation:** Use On-Demand for unpredictable workloads.

### Auto Scaling

Configure auto-scaling for provisioned tables:

```bash
aws dynamodb update-table \
  --table-name user-sessions \
  --billing-mode PROVISIONED \
  --provisioned-throughput ReadCapacityUnits=100,WriteCapacityUnits=50 \
  --cli-input-json '{
    "ProvisionedThroughput": {
      "ReadCapacityUnits": 100,
      "WriteCapacityUnits": 50
    }
  }' \
  --cli-input-json '{
    "GlobalSecondaryIndexUpdates": [{
      "Update": {
        "IndexName": "SessionIndex",
        "ProvisionedThroughput": {
          "ReadCapacityUnits": 50,
          "WriteCapacityUnits": 25
        }
      }
    }]
  }'
```

### Time-to-Live (TTL)

Enable TTL to automatically expire old items:

```python
import boto3

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('user-sessions')

# Update table TTL
response = dynamodb.meta.client.update_time_to_live(
    TableName='user-sessions',
    TimeToLiveSpecification={
        'AttributeName': 'expiry_date',
        'Enabled': True
    }
)
```

**Savings:** Automatically delete expired data, reducing storage costs.

### On-Demand Backup

Use on-demand backups instead of continuous backups:

```bash
# Enable point-in-time recovery (continuous)
aws dynamodb update-continuous-backups \
  --table-name user-sessions \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true
```

Cost: $0.20/GB-month

**Alternative:** On-demand backups only when needed

```bash
aws dynamodb create-backup \
  --table-name user-sessions \
  --backup-name user-sessions-backup-$(date +%Y%m%d)
```

---

## ElastiCache Optimization

### Node Configuration

#### Right-Sizing Analysis

```
Current: cache.r5.large (13 GB RAM, 2 vCPU)
Avg Memory: 40% used
Avg Connections: 100/65,000 (0.15%)

Recommendation: cache.r5.medium (6.5 GB RAM, 2 vCPU)
Monthly Cost: $97.60 → $49.80
Savings: $47.80/month (49%)
```

### Cluster Mode vs. Replication Group

**Replication Group (Recommended for Production):**
```
Primary: cache.r5.large
Replicas: 2 × cache.r5.large
Total Cost: $292.80/month
```

**Cluster Mode (for scaling):**
```
Shards: 4 × cache.r5.medium
Total Cost: $199.20/month
Benefits: Better horizontal scaling
```

### Redis vs. Memcached

| Feature | Redis | Memcached |
|---------|-------|-----------|
| Persistence | Yes | No |
| Data Types | Rich | String |
| Replication | Yes | No |
| Cost | Higher | Lower |
| Use Case | Primary cache, sessions | Simple cache |

**Recommendation:** Use Redis for production with persistence.

---

## Database Architecture Optimization

### Read Replicas

Offload read traffic to replicas:

```bash
# Create read replica
aws rds create-db-instance-read-replica \
  --db-instance-identifier parts-finder-prod-replica \
  --source-db-instance-identifier parts-finder-prod \
  --db-instance-class db.r5.large
```

**Cost-Benefit:**
```
Cost: $176.50/month for replica
Benefit: 50% reduction in primary DB CPU
Result: Ability to use smaller primary instance
Net Savings: $100+/month
```

### Data Archiving

Archive historical data to cheaper storage:

```sql
-- Create archive table (in separate database)
CREATE TABLE leads_archive (
  LIKE leads INCLUDING ALL
);

-- Move data older than 1 year
INSERT INTO leads_archive
SELECT * FROM leads
WHERE created_at < NOW() - INTERVAL '1 year';

-- Delete from production
DELETE FROM leads
WHERE created_at < NOW() - INTERVAL '1 year';

-- Archive table can be moved to cheaper DB instance
```

**Savings:**
- Reduced active storage
- Smaller primary database
- Faster query performance

### Database Consolidation

Combine multiple small databases:

```
Current:
- Database A: db.t3.medium ($29/month)
- Database B: db.t3.medium ($29/month)
- Database C: db.t3.small ($15/month)
Total: $73/month

Consolidated:
- Single database: db.r5.large ($176.50/month)
- Serves all three applications
- Better resource utilization
```

---

## Monitoring and Metrics

### Key Metrics to Monitor

1. **CPU Utilization**
   ```python
   avg_cpu = get_rds_metric('CPUUtilization', 'parts-finder-prod', 30)
   ```

2. **Connection Count**
   ```python
   avg_connections = get_rds_metric('DatabaseConnections', 'parts-finder-prod', 30)
   ```

3. **Storage Usage**
   ```python
   storage_used = get_rds_storage('parts-finder-prod')
   storage_percent = (storage_used / allocated_storage) * 100
   ```

4. **Read/Write IOPS**
   ```python
   read_iops = get_rds_metric('ReadIOPS', 'parts-finder-prod', 30)
   write_iops = get_rds_metric('WriteIOPS', 'parts-finder-prod', 30)
   ```

5. **Latency**
   ```python
   read_latency = get_rds_metric('ReadLatency', 'parts-finder-prod', 30)
   write_latency = get_rds_metric('WriteLatency', 'parts-finder-prod', 30)
   ```

### CloudWatch Dashboard Queries

```
# Average CPU utilization by database
avg by (db_instance_identifier) (aws_rds_cpuutilization)

# Database connection count
aws_rds_database_connections

# Storage utilization percentage
(aws_rds_storage_used / aws_rds_storage_allocated) * 100

# Read/write latency
avg by (db_instance_identifier) (aws_rds_readlatency)
avg by (db_instance_identifier) (aws_rds_writelatency)
```

---

## Automation Scripts

### Database Cost Analysis Script

```python
#!/usr/bin/env python3
"""
Database Cost Analysis Script
Analyzes RDS, DynamoDB, and ElastiCache costs
"""

import boto3
from datetime import datetime, timedelta

def analyze_rds_costs():
    """Analyze RDS instance costs and utilization"""
    rds = boto3.client('rds')
    cw = boto3.client('cloudwatch')

    results = []

    # Get all instances
    response = rds.describe_db_instances()

    for db in response['DBInstances']:
        db_id = db['DBInstanceIdentifier']
        db_class = db['DBInstanceClass']
        engine = db['Engine']
        multi_az = db['MultiAZ']
        allocated_storage = db['AllocatedStorage']
        storage_type = db['StorageType']

        # Get tags
        arn = f"arn:aws:rds:{rds.meta.region_name}:{boto3.client('sts').get_caller_identity()['Account']}:db:{db_id}"
        try:
            tags = rds.list_tags_for_resource(ResourceName=arn)['TagList']
            tag_dict = {tag['Key']: tag['Value'] for tag in tags}
        except Exception:
            tag_dict = {}

        # Get utilization metrics
        end_time = datetime.now()
        start_time = end_time - timedelta(days=30)

        cpu_response = cw.get_metric_statistics(
            Namespace='AWS/RDS',
            MetricName='CPUUtilization',
            Dimensions=[{'Name': 'DBInstanceIdentifier', 'Value': db_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average', 'Maximum']
        )

        conn_response = cw.get_metric_statistics(
            Namespace='AWS/RDS',
            MetricName='DatabaseConnections',
            Dimensions=[{'Name': 'DBInstanceIdentifier', 'Value': db_id}],
            StartTime=start_time,
            EndTime=end_time,
            Period=3600 * 24,
            Statistics=['Average', 'Maximum']
        )

        avg_cpu = sum(m['Average'] for m in cpu_response.get('Datapoints', [])) / len(cpu_response.get('Datapoints', [1]))
        max_cpu = max(m['Maximum'] for m in cpu_response.get('Datapoints', [{'Maximum': 0}]))

        avg_conn = sum(m['Average'] for m in conn_response.get('Datapoints', [])) / len(conn_response.get('Datapoints', [1]))

        # Estimate monthly cost
        monthly_cost = estimate_rds_cost(db_class, multi_az, allocated_storage, storage_type)

        # Generate recommendation
        if avg_cpu < 40 and tag_dict.get('Environment') != 'production':
            recommendation = 'Consider downsizing'
        elif avg_cpu > 75:
            recommendation = 'Consider upgrading or adding read replica'
        else:
            recommendation = 'Current size is appropriate'

        results.append({
            'db_id': db_id,
            'engine': engine,
            'db_class': db_class,
            'environment': tag_dict.get('Environment', 'unknown'),
            'avg_cpu': round(avg_cpu, 2),
            'max_cpu': round(max_cpu, 2),
            'avg_connections': round(avg_conn, 0),
            'multi_az': multi_az,
            'monthly_cost': round(monthly_cost, 2),
            'recommendation': recommendation
        })

    return results

def estimate_rds_cost(db_class, multi_az, storage_gb, storage_type):
    """Estimate monthly RDS cost"""
    # Base instance cost (us-east-1)
    pricing = {
        'db.t3.micro': 15.00,
        'db.t3.small': 29.00,
        'db.t3.medium': 58.00,
        'db.t3.large': 116.00,
        'db.t3.xlarge': 232.00,
        'db.r5.large': 176.50,
        'db.r5.xlarge': 353.00,
        'db.r5.2xlarge': 706.00,
        'db.r5.4xlarge': 1,412.00
    }

    base_cost = pricing.get(db_class, 200.00)
    if multi_az:
        base_cost *= 2

    # Storage cost
    storage_pricing = {
        'gp2': 0.10,
        'gp3': 0.08,
        'io1': 0.125
    }
    storage_cost = storage_gb * storage_pricing.get(storage_type, 0.10)

    return base_cost + storage_cost

if __name__ == '__main__':
    results = analyze_rds_costs()

    print("RDS Cost Analysis")
    print("=" * 80)
    for r in results:
        print(f"\n{r['db_id']} ({r['engine']})")
        print(f"  Instance Class: {r['db_class']}")
        print(f"  Environment: {r['environment']}")
        print(f"  CPU: {r['avg_cpu']}% avg, {r['max_cpu']}% max")
        print(f"  Connections: {r['avg_connections']} avg")
        print(f"  Multi-AZ: {r['multi_az']}")
        print(f"  Monthly Cost: ${r['monthly_cost']:.2f}")
        print(f"  Recommendation: {r['recommendation']}")
```

---

## Summary and Checklist

### Optimization Checklist

**RDS:**
- [ ] Analyze CPU utilization (30 days)
- [ ] Analyze connection counts
- [ ] Right-size underutilized instances
- [ ] Purchase Reserved Instances for baseline (70% coverage)
- [ ] Evaluate Multi-AZ necessity
- [ ] Consider read replicas instead of Multi-AZ
- [ ] Migrate storage to gp3
- [ ] Configure optimal backup retention (3-7 days)
- [ ] Implement connection pooling (PgBouncer)

**DynamoDB:**
- [ ] Choose appropriate capacity mode
- [ ] Configure auto-scaling for provisioned tables
- [ ] Enable TTL for expiring data
- [ ] Use on-demand backups instead of continuous
- [ ] Review GSI usage and configuration

**ElastiCache:**
- [ ] Analyze memory utilization
- [ ] Right-size cache nodes
- [ ] Choose between Redis and Memcached
- [ ] Configure appropriate replication
- [ ] Use cluster mode for large datasets

**General:**
- [ ] Archive historical data
- [ ] Consolidate small databases
- [ ] Implement monitoring and alerts
- [ ] Review quarterly

### Expected Savings

| Optimization | Monthly Savings | Implementation Effort |
|--------------|-----------------|----------------------|
| RDS Right-Sizing | $500 | Medium |
| RDS Reserved Instances | $300 | Low |
| Disable Multi-AZ (non-prod) | $400 | Low |
| Storage Migration (gp2→gp3) | $100 | Low |
| Connection Pooling | $200 | Medium |
| DynamoDB Optimization | $150 | Low |
| ElastiCache Right-Sizing | $100 | Medium |
| Data Archiving | $200 | High |
| **Total** | **$1,950** | - |

**Document Version**: 1.0
**Last Updated**: 2026-01-22
**Maintained By**: FinOps Team
