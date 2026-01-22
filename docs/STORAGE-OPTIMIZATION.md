# Storage Cost Optimization Guide

## Overview

This guide provides comprehensive strategies for optimizing storage costs in Parts Business Finder platform. Storage services typically account for 15-20% of total cloud costs, and significant savings can be achieved through proper lifecycle management and tier selection.

## Table of Contents

1. [Storage Services Overview](#storage-services-overview)
2. [S3 Optimization](#s3-optimization)
3. [EBS Optimization](#ebs-optimization)
4. [Snapshot Optimization](#snapshot-optimization)
5. [Storage Monitoring](#storage-monitoring)
6. [Automation Scripts](#automation-scripts)

---

## Storage Services Overview

### Current Storage Infrastructure

```
S3 Buckets:
- parts-finder-uploads (Standard): 500 GB
- parts-finder-backups (Standard-IA): 2 TB
- parts-finder-logs (Standard): 1 TB
- parts-finder-archive (Glacier): 5 TB

EBS Volumes:
- Production (gp2): 1 TB (10 volumes)
- Staging (gp2): 500 GB (5 volumes)
- Development (gp2): 200 GB (5 volumes)

Snapshots:
- Daily snapshots (7-day retention)
- Weekly snapshots (30-day retention)
- Manual snapshots (various ages)
```

### Cost Breakdown

| Service | Monthly Cost | Percentage |
|---------|-------------|------------|
| S3 Standard | $230 | 23% |
| S3 Standard-IA | $250 | 25% |
| S3 Glacier | $50 | 5% |
| EBS Storage | $400 | 40% |
| EBS Snapshots | $70 | 7% |
| **Total** | **$1,000** | **100%** |

---

## S3 Optimization

### Storage Tiers

| Tier | Cost/GB | Access Time | Use Case |
|------|---------|-------------|----------|
| Standard | $0.023 | Immediate | Frequently accessed |
| Intelligent-Tiering | $0.0125 | Immediate | Mixed access patterns |
| Standard-IA | $0.0125 | Immediate | Infrequent access |
| One Zone-IA | $0.01 | Immediate | Infrequent, non-critical |
| Glacier IR | $0.004 | Minutes (5-12) | Rarely accessed |
| Glacier | $0.004 | Hours (3-5) | Archival |
| Deep Archive | $0.00099 | Hours (12) | Long-term archival |

### Lifecycle Policies

#### Policy Configuration

```json
{
  "Rules": [
    {
      "Id": "ArchiveRecentData",
      "Status": "Enabled",
      "Filter": {
        "Prefix": "data/"
      },
      "Transitions": [
        {
          "Days": 30,
          "StorageClass": "INTELLIGENT_TIERING"
        },
        {
          "Days": 90,
          "StorageClass": "STANDARD_IA"
        },
        {
          "Days": 180,
          "StorageClass": "GLACIER_IR"
        },
        {
          "Days": 365,
          "StorageClass": "DEEP_ARCHIVE"
        }
      ]
    },
    {
      "Id": "ExpireLogs",
      "Status": "Enabled",
      "Filter": {
        "Prefix": "logs/"
      },
      "Expiration": {
        "Days": 90
      }
    }
  ]
}
```

#### Applying Lifecycle Policy

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket parts-finder-uploads \
  --lifecycle-configuration file://lifecycle-policy.json
```

### Lifecycle Policy Examples

#### Example 1: User Uploads
```
Data: 500 GB uploads bucket

Without lifecycle:
- All in Standard: 500 GB × $0.023 = $11.50/month

With lifecycle:
- 30 days in Standard: 100 GB × $0.023 = $2.30
- 60 days in Intelligent-Tiering: 100 GB × $0.0125 = $1.25
- 90 days in Standard-IA: 100 GB × $0.0125 = $1.25
- 180 days in Glacier IR: 100 GB × $0.004 = $0.40
- 365+ days in Deep Archive: 100 GB × $0.00099 = $0.10
Total: $5.30/month

Savings: $6.20/month (54%)
```

#### Example 2: Backups
```
Data: 2 TB backup bucket

Without lifecycle:
- All in Standard: 2 TB × $0.023 = $46.00/month

With lifecycle:
- 30 days in Standard: 200 GB × $0.023 = $4.60
- 90 days in Standard-IA: 400 GB × $0.0125 = $5.00
- 180 days in Glacier IR: 600 GB × $0.004 = $2.40
- 365+ days in Deep Archive: 800 GB × $0.00099 = $0.79
Total: $12.79/month

Savings: $33.21/month (72%)
```

### Bucket Analysis

#### Find Large Objects

```bash
# List all objects sorted by size
aws s3api list-objects-v2 \
  --bucket parts-finder-uploads \
  --query 'sort_by(Contents, &Size)[*].[Key,Size]' \
  --output text | sort -k2 -rn | head -20
```

#### Find Unaccessed Objects

```bash
# Use S3 Inventory to identify old objects
aws s3api put-bucket-configuration \
  --bucket parts-finder-uploads \
  --inventory-configuration '{
    "Id": "access-analysis",
    "IsEnabled": true,
    "Destination": {
      "S3BucketDestination": {
        "AccountId": "123456789012",
        "Bucket": "parts-finder-logs",
        "Format": "CSV"
      }
    },
    "Schedule": {
      "Frequency": "Daily"
    },
    "IncludedObjectVersions": "Current"
  }'
```

#### Empty Bucket Cleanup

```bash
# Empty and delete unused buckets
for bucket in $(aws s3 ls | awk '{print $3}'); do
  object_count=$(aws s3 ls s3://$bucket --recursive | wc -l)
  if [ $object_count -eq 0 ]; then
    echo "Deleting empty bucket: $bucket"
    aws s3 rb s3://$bucket
  fi
done
```

### S3 Versioning Optimization

Versioning provides data protection but doubles storage costs:

```bash
# Check if versioning is enabled
aws s3api get-bucket-versioning \
  --bucket parts-finder-uploads
```

**Cost Impact:**
```
Current object: 100 GB
5 versions: 100 GB × 5 = 500 GB
Total: 600 GB (6x cost increase)
```

**Optimization:**
1. Enable lifecycle to expire old versions
2. Use non-current version lifecycle

```json
{
  "Rules": [
    {
      "Id": "DeleteOldVersions",
      "Status": "Enabled",
      "NoncurrentVersionExpiration": {
        "NoncurrentDays": 90
      }
    }
  ]
}
```

### S3 Transfer Acceleration

Consider for frequent long-distance transfers:

```bash
# Enable transfer acceleration
aws s3api put-bucket-accelerate-configuration \
  --bucket parts-finder-uploads \
  --accelerate-configuration Status=Enabled
```

**Cost:**
- Transfer: $0.04-0.08/GB (varies by region)
- Benefit: 50-500% faster transfers

**Use when:**
- Transfers > 100 GB/month
- Long distances (> 1,000 miles)
- Time-sensitive uploads

---

## EBS Optimization

### Volume Types

| Type | Cost/GB | IOPS | Throughput | Use Case |
|------|---------|------|------------|----------|
| gp2 | $0.10 | Up to 3,000 (included) | 125-250 MB/s | General purpose |
| gp3 | $0.08 | 3,000 (included), up to 16,000 | 125-500 MB/s | Cost-optimized |
| io1 | $0.125 | Up to 80,000 | Up to 1,000 MB/s | High performance |
| io2 | $0.125 | Up to 256,000 | Up to 1,000 MB/s | Critical I/O |
| st1 | $0.045 | Up to 500 | 500 MB/s | Throughput |
| sc1 | $0.025 | Up to 250 | 250 MB/s | Cold data |

### Migration to gp3

gp3 is generally more cost-effective than gp2:

**Example:**
```
Current: 500 GB gp2 @ $50/month
- IOPS: Included (up to 1,500 for 500 GB)
- Throughput: 125 MB/s

Recommended: 500 GB gp3 @ $40/month
- IOPS: 3,000 included (can add more if needed)
- Throughput: 125 MB/s (can increase to 250 MB/s for $5/month)

Savings: $10/month (20%)
Performance: Better or equal
```

**Migration Process:**

1. Create snapshot
```bash
aws ec2 create-snapshot \
  --volume-id vol-1234567890abcdef0 \
  --description "Before gp3 migration"
```

2. Create new volume from snapshot
```bash
aws ec2 create-volume \
  --availability-zone us-east-1a \
  --volume-type gp3 \
  --size 500 \
  --iops 3000 \
  --throughput 125 \
  --snapshot-id snap-1234567890abcdef0
```

3. Attach new volume to instance
```bash
aws ec2 attach-volume \
  --device /dev/sdf \
  --instance-id i-1234567890abcdef0 \
  --volume-id vol-new1234567890abcdef0
```

4. Mount and copy data
```bash
sudo mkfs -t xfs /dev/xvdf
sudo mount /dev/xvdf /mnt/new
sudo rsync -aHAXxv /mnt/old/ /mnt/new/
```

### Right-Sizing Volumes

Analyze and right-size underutilized volumes:

```bash
# Check volume utilization
for volume_id in $(aws ec2 describe-volumes \
  --filters Name=attachment.device-id,Values=/dev/sd* \
  --query 'Volumes[*].VolumeId' --output text); do

  # Get device mapping
  instance_id=$(aws ec2 describe-volumes \
    --volume-ids $volume_id \
    --query 'Volumes[0].Attachments[0].InstanceId' --output text)

  # SSH to instance and check utilization
  echo "Volume: $volume_id, Instance: $instance_id"
done
```

**Example:**
```
Current: 500 GB volume, 20% used (100 GB)
Cost: 500 GB × $0.08 (gp3) = $40/month

Recommended: 150 GB volume (50% buffer)
Cost: 150 GB × $0.08 (gp3) = $12/month

Savings: $28/month (70%)
```

### Unused Volume Cleanup

Delete unattached volumes:

```bash
# Find all unattached volumes
aws ec2 describe-volumes \
  --filters Name=status,Values=available \
  --query 'Volumes[*].[VolumeId,Size,CreateTime]' \
  --output table

# Delete old unattached volumes (>30 days)
cutoff_date=$(date -u -d '30 days ago' +%Y-%m-%d)

for volume_id in $(aws ec2 describe-volumes \
  --filters Name=status,Values=available \
  --query 'Volumes[?CreateTime<`'$cutoff_date'`].VolumeId' \
  --output text); do

  echo "Deleting unattached volume: $volume_id"
  aws ec2 delete-volume --volume-id $volume_id
done
```

---

## Snapshot Optimization

### Snapshot Management Strategy

```
Production:
- Daily snapshots: 7 days retention
- Weekly snapshots: 4 weeks retention
- Monthly snapshots: 12 months retention

Staging:
- Daily snapshots: 7 days retention
- Weekly snapshots: 4 weeks retention

Development:
- No automatic snapshots
- Manual snapshots only before changes
```

### Automated Snapshot Cleanup

```python
#!/usr/bin/env python3
"""
Delete old EBS snapshots
"""

import boto3
from datetime import datetime, timedelta

def delete_old_snapshots(days_to_keep=90):
    """Delete snapshots older than N days"""
    ec2 = boto3.client('ec2')

    # Get snapshots owned by this account
    account_id = boto3.client('sts').get_caller_identity()['Account']
    response = ec2.describe_snapshots(OwnerIds=[account_id])

    cutoff_date = datetime.now() - timedelta(days=days_to_keep)

    for snapshot in response['Snapshots']:
        snapshot_id = snapshot['SnapshotId']
        start_time = snapshot['StartTime']
        description = snapshot.get('Description', '')
        tags = {tag['Key']: tag['Value']
                for tag in snapshot.get('Tags', [])}

        # Skip AMI snapshots and tagged snapshots
        if 'ami-' in description.lower():
            continue
        if tags.get('KeepForever') == 'true':
            continue

        # Delete old snapshots
        if start_time < cutoff_date.replace(tzinfo=start_time.tzinfo):
            print(f"Deleting snapshot: {snapshot_id} ({description})")
            ec2.delete_snapshot(SnapshotId=snapshot_id)

if __name__ == '__main__':
    delete_old_snapshots(days_to_keep=90)
```

### Snapshot Archive to S3

For long-term retention, export snapshots to S3 Glacier:

```bash
# Export snapshot to S3
aws ec2 create-instance-export-task \
  --instance-export-details '{"InstanceId": "i-1234567890abcdef0", "TargetEnvironment": "vmware"}' \
  --s3-bucket parts-finder-exports \
  --s3-prefix snapshots/ \
  --description "Snapshot for archival"
```

**Cost Comparison:**
```
Snapshot storage: $0.05/GB-month
S3 Standard-IA: $0.0125/GB-month
S3 Glacier: $0.004/GB-month

500 GB snapshot:
- EBS: $25/month
- S3 Standard-IA: $6.25/month
- S3 Glacier: $2.00/month
```

---

## Storage Monitoring

### Key Metrics

1. **S3 Storage by Tier**
   ```python
   s3 = boto3.client('s3')
   cw = boto3.client('cloudwatch')

   metrics = ['BucketSizeBytes', 'NumberOfObjects']

   for metric in metrics:
       response = cw.get_metric_statistics(
           Namespace='AWS/S3',
           MetricName=metric,
           Dimensions=[
               {'Name': 'BucketName', 'Value': 'parts-finder-uploads'},
               {'Name': 'StorageType', 'Value': 'StandardStorage'}
           ],
           StartTime=datetime.now() - timedelta(days=1),
           EndTime=datetime.now(),
           Period=86400,
           Statistics=['Average']
       )
   ```

2. **EBS Volume Utilization**
   ```bash
   # Check disk space on EC2 instances
   ssh ec2-user@i-1234567890abcdef0 "df -h"
   ```

3. **Snapshot Growth Rate**
   ```python
   # Monitor snapshot count and total size
   snapshots = ec2.describe_snapshots(OwnerIds=[account_id])
   total_size = sum(s['VolumeSize'] for s in snapshots['Snapshots'])
   ```

### CloudWatch Dashboards

```
# S3 storage by bucket
sum by (bucket_name) (aws_s3_bucket_size_bytes)

# S3 storage by storage class
sum by (storage_type) (aws_s3_bucket_size_bytes)

# EBS volume size by type
sum by (volume_type) (aws_ebs_volume_size_bytes)

# Snapshot storage cost
aws_billing_total_cost{service_name="Amazon EBS", usage_type="EBS:SnapshotUsage"}
```

---

## Automation Scripts

### S3 Cost Analyzer

```python
#!/usr/bin/env python3
"""
Analyze S3 costs and provide optimization recommendations
"""

import boto3
from datetime import datetime, timedelta

def analyze_s3_buckets():
    """Analyze all S3 buckets for cost optimization"""
    s3 = boto3.client('s3')
    cw = boto3.client('cloudwatch')

    results = []

    # Get all buckets
    buckets = s3.list_buckets()

    for bucket in buckets['Buckets']:
        bucket_name = bucket['Name']

        # Get tags
        try:
            tags = s3.get_bucket_tagging(Bucket=bucket_name)
            tag_dict = {tag['Key']: tag['Value'] for tag in tags['TagSet']}
        except Exception:
            tag_dict = {}

        # Get bucket size
        try:
            size_response = cw.get_metric_statistics(
                Namespace='AWS/S3',
                MetricName='BucketSizeBytes',
                Dimensions=[
                    {'Name': 'BucketName', 'Value': bucket_name},
                    {'Name': 'StorageType', 'Value': 'StandardStorage'}
                ],
                StartTime=datetime.now() - timedelta(days=1),
                EndTime=datetime.now(),
                Period=86400,
                Statistics=['Average']
            )

            size_bytes = size_response['Datapoints'][0]['Average']
            size_gb = size_bytes / (1024 ** 3)
        except Exception:
            size_gb = 0

        # Check lifecycle configuration
        try:
            lifecycle = s3.get_bucket_lifecycle_configuration(
                Bucket=bucket_name
            )
            has_lifecycle = True
        except Exception:
            has_lifecycle = False

        # Calculate potential savings
        if not has_lifecycle and size_gb > 10:
            # Assume 30% could be archived
            archival_gb = size_gb * 0.30
            current_cost = size_gb * 0.023
            optimized_cost = (size_gb - archival_gb) * 0.023 + archival_gb * 0.004
            potential_savings = current_cost - optimized_cost
        else:
            potential_savings = 0

        results.append({
            'bucket': bucket_name,
            'size_gb': round(size_gb, 2),
            'environment': tag_dict.get('Environment', 'unknown'),
            'has_lifecycle': has_lifecycle,
            'monthly_cost': round(size_gb * 0.023, 2),
            'potential_savings': round(potential_savings, 2),
            'recommendation': 'Enable lifecycle policy' if not has_lifecycle and size_gb > 10 else 'Optimal'
        })

    return results

if __name__ == '__main__':
    results = analyze_s3_buckets()

    print("S3 Cost Analysis")
    print("=" * 80)
    total_savings = 0

    for r in results:
        print(f"\n{r['bucket']}")
        print(f"  Size: {r['size_gb']} GB")
        print(f"  Environment: {r['environment']}")
        print(f"  Lifecycle: {'Enabled' if r['has_lifecycle'] else 'Not configured'}")
        print(f"  Monthly Cost: ${r['monthly_cost']:.2f}")
        if r['potential_savings'] > 0:
            print(f"  Potential Savings: ${r['potential_savings']:.2f}")
            print(f"  Recommendation: {r['recommendation']}")
        total_savings += r['potential_savings']

    print(f"\nTotal Potential Savings: ${total_savings:.2f}/month")
```

---

## Summary and Checklist

### Optimization Checklist

**S3:**
- [ ] Analyze bucket sizes and access patterns
- [ ] Implement lifecycle policies for all buckets
- [ ] Enable Intelligent-Tiering for mixed access
- [ ] Archive to Glacier for old data (>90 days)
- [ ] Clean up empty buckets
- [ ] Optimize versioning settings
- [ ] Enable S3 Inventory for analysis
- [ ] Delete old objects with expiration rules

**EBS:**
- [ ] Migrate volumes to gp3
- [ ] Right-size underutilized volumes
- [ ] Delete unattached volumes
- [ ] Monitor disk utilization
- [ ] Use appropriate volume type per workload

**Snapshots:**
- [ ] Define snapshot retention policy
- [ ] Delete old snapshots automatically
- [ ] Archive long-term snapshots to S3
- [ ] Tag snapshots for management
- [ ] Review snapshot costs monthly

**General:**
- [ ] Monitor storage costs weekly
- [ ] Set up cost alerts for storage
- [ ] Review quarterly
- [ ] Document storage policies

### Expected Savings

| Optimization | Monthly Savings | Implementation Effort |
|--------------|-----------------|----------------------|
| S3 Lifecycle Policies | $400 | Low |
| S3 Intelligent-Tiering | $200 | Low |
| Archive to Glacier | $300 | Medium |
| EBS gp2→gp3 Migration | $100 | Medium |
| EBS Right-Sizing | $200 | Medium |
| Unused Volume Cleanup | $100 | Low |
| Snapshot Optimization | $100 | Low |
| **Total** | **$1,400** | - |

**Document Version**: 1.0
**Last Updated**: 2026-01-22
**Maintained By**: FinOps Team
