# EC2 Instance Optimization Guide

## Overview

This guide provides detailed strategies for optimizing EC2 instance costs in the Parts Business Finder platform. EC2 typically accounts for 40-50% of total compute costs, making it a high-impact optimization target.

## Table of Contents

1. [Instance Right-Sizing](#instance-right-sizing)
2. [Reserved Instances Strategy](#reserved-instances-strategy)
3. [Spot Instances](#spot-instances)
4. [Auto-Scaling Optimization](#auto-scaling-optimization)
5. [Instance Type Selection](#instance-type-selection)
6. [Monitoring and Metrics](#monitoring-and-metrics)
7. [Automation Scripts](#automation-scripts)

---

## Instance Right-Sizing

### Analysis Process

1. **Gather Utilization Data**
   ```bash
   # Get CPU utilization over 30 days
   aws cloudwatch get-metric-statistics \
     --namespace AWS/EC2 \
     --metric-name CPUUtilization \
     --dimensions Name=InstanceId,Value=i-1234567890abcdef0 \
     --start-time $(date -u -d '30 days ago' +%Y-%m-%dT%H:%M:%S) \
     --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
     --period 3600 \
     --statistics Average,Maximum,Minimum
   ```

2. **Determine Baseline Utilization**
   - Calculate average CPU over 30 days
   - Identify peak utilization periods
   - Check memory utilization (requires CloudWatch agent)

3. **Right-Sizing Rules**

   | Current Utilization | Recommended Action | Savings Potential |
   |---------------------|-------------------|-------------------|
   | CPU < 30% | Downsize 1-2 sizes | 30-50% |
   | CPU 30-70% | No change | - |
   | CPU 70-80% | Monitor closely | - |
   | CPU > 80% | Upgrade or scale out | Avoid downtime |

### Right-Sizing Examples

#### Example 1: Development Server
```
Current: t3.xlarge (4 vCPU, 16 GB RAM)
Avg CPU: 20%
Avg Memory: 35%
Monthly Cost: $117.14

Recommendation: t3.medium (2 vCPU, 8 GB RAM)
Monthly Cost: $29.29
Savings: $87.85/month (75%)
```

#### Example 2: Web Server
```
Current: t3.2xlarge (8 vCPU, 32 GB RAM)
Avg CPU: 45%
Peak CPU: 65%
Monthly Cost: $234.28

Recommendation: t3.xlarge (4 vCPU, 16 GB RAM)
With auto-scaling: 2-4 instances
Monthly Cost: $117.14 - $234.28 (average)
Savings: $58.57/month (25%)
```

#### Example 3: Database Server
```
Current: r5.4xlarge (16 vCPU, 128 GB RAM)
Avg CPU: 55%
Avg Memory: 70%
Monthly Cost: $780.80

Recommendation: r5.2xlarge (8 vCPU, 64 GB RAM)
Monthly Cost: $390.40
Savings: $390.40/month (50%)
```

### Instance Type Mapping

For downscaling, follow this hierarchy:
```
General Purpose (t3/m5):
nano → micro → small → medium → large → xlarge → 2xlarge → 4xlarge → 8xlarge

Memory Optimized (r5):
large → xlarge → 2xlarge → 4xlarge → 8xlarge → 12xlarge → 16xlarge → 24xlarge

Compute Optimized (c5):
large → xlarge → 2xlarge → 4xlarge → 9xlarge → 12xlarge → 18xlarge → 24xlarge
```

---

## Reserved Instances Strategy

### When to Purchase Reserved Instances

Purchase RIs for instances that:
- Run 24/7
- Have consistent utilization patterns
- Are part of baseline capacity (not auto-scaled)
- Are planned to run for at least 1 year

### RI Purchase Calculation

**Step 1: Determine Baseline**

```python
# Calculate baseline from utilization data
baseline_instances = min(
    hourly_instance_count_over_month
)

print(f"Baseline: {baseline_instances} instances")
```

**Step 2: Calculate Break-even**

```python
# Example calculation
on_demand_cost = 117.14  # t3.xlarge monthly
ri_1yr_cost = 77.20      # 1-year RI upfront + hourly
ri_3yr_cost = 46.30      # 3-year RI upfront + hourly

break_even_months_1yr = (upfront_payment) / (monthly_savings)
break_even_months_1yr = (77.20 * 12 - on_demand_cost * 12) / (on_demand_cost - ri_1yr_cost)

# Generally breaks even at 6-7 months
```

**Step 3: Determine Purchase Quantity**

```python
# Purchase 70% of baseline as 1-year RIs
ri_quantity = int(baseline_instances * 0.70)

# Remaining 30% covered by:
# - Spot instances (dev/staging)
# - On-demand (scaling buffer)
```

### RI Pricing Examples (us-east-1)

| Instance Type | On-Demand | 1-Year RI | 3-Year RI | 1-Year Savings | 3-Year Savings |
|---------------|-----------|-----------|-----------|----------------|----------------|
| t3.large | $58.57 | $39.00 | $23.40 | 33% | 60% |
| t3.xlarge | $117.14 | $77.20 | $46.30 | 34% | 60% |
| t3.2xlarge | $234.28 | $154.40 | $92.60 | 34% | 60% |
| m5.large | $69.12 | $47.60 | $28.56 | 31% | 59% |
| r5.large | $97.60 | $66.80 | $40.08 | 32% | 59% |
| r5.xlarge | $195.20 | $133.60 | $80.16 | 32% | 59% |

### Recommended RI Strategy for Parts Finder

#### Production Environment
```
Web Servers: 2x t3.large (baseline) → 1-year RIs
API Servers: 2x t3.xlarge (baseline) → 1-year RIs
Database: 2x r5.xlarge (baseline) → 1-year RIs

Total Commitment: 6 RIs
Monthly Savings: ~$500/month
```

#### Staging Environment
```
No RIs - Use on-demand with auto-scaling
Reason: Inconsistent usage patterns
```

#### Development Environment
```
No RIs - Use Spot instances
Reason: Interruptible workloads, cost optimization priority
```

---

## Spot Instances

### Spot Instance Use Cases

Use Spot instances for:
- Batch processing jobs
- CI/CD build agents
- Development/testing environments
- Background workers
- Data processing tasks

### Spot Instance Savings

| Instance Type | On-Demand | Spot | Savings |
|---------------|-----------|------|---------|
| t3.large | $0.0832/hr | $0.02-0.03/hr | 64-76% |
| t3.xlarge | $0.1664/hr | $0.04-0.06/hr | 64-76% |
| m5.large | $0.096/hr | $0.03-0.04/hr | 58-69% |
| c5.large | $0.085/hr | $0.02-0.03/hr | 65-76% |

### Spot Instance Best Practices

1. **Use Spot Fleets**
   ```python
   import boto3

   ec2 = boto3.client('ec2')

   response = ec2.request_spot_fleet(
       SpotFleetRequestConfig={
           'IamFleetRole': 'arn:aws:iam::123456789012:role/spot-fleet-role',
           'SpotPrice': 'auto',
           'TargetCapacity': 10,
           'LaunchSpecifications': [
               {
                   'ImageId': 'ami-1234567890abcdef0',
                   'InstanceType': 't3.large',
                   'KeyName': 'parts-finder-key',
                   'SubnetId': 'subnet-12345',
                   'UserData': '''#!/bin/bash
                       # Handle spot termination
                       yum install -y aws-cli
                       echo '#!/bin/bash' > /usr/local/bin/graceful-shutdown
                       echo 'curl -X POST http://localhost:8080/shutdown' >> /usr/local/bin/graceful-shutdown
                   '''.strip()
               }
           ],
           'AllocationStrategy': 'diversified',  # Spread across instance types
           'InstanceInterruptionBehavior': 'terminate'  # or 'stop' for stateful apps
       }
   )
   ```

2. **Implement Graceful Shutdown**
   ```python
   import signal
   import sys

   def handle_spot_termination(signum, frame):
       print("Spot termination notice received")
       # Save state
       # Complete current work
       # Notify monitoring system
       sys.exit(0)

   signal.signal(signal.SIGTERM, handle_spot_termination)

   # Poll for termination notice
   import requests
   import time

   while True:
       try:
           response = requests.get('http://169.254.169.254/latest/meta-data/spot/termination-time')
           print(f"Termination at: {response.text}")
           handle_spot_termination(None, None)
       except requests.exceptions.HTTPError:
           pass
       time.sleep(5)
   ```

3. **Use Instance Hibernation** (for stateful apps)
   ```bash
   # Enable instance hibernation
   aws ec2 run-instances \
     --image-id ami-1234567890abcdef0 \
     --instance-type t3.large \
     --hibernation-options '{"Configured":true}' \
     --credit-specification '{"CpuCredits":"standard"}'
   ```

### Spot Instance Recommendations

#### Development Environment
```
Type: t3.large Spot Fleet
Target Capacity: 4 instances
Allocation Strategy: lowest-price
Estimated Savings: $200/month
```

#### Batch Processing
```
Type: m5.2xlarge Spot Fleet
Target Capacity: 10 instances (as needed)
Allocation Strategy: capacity-optimized
Estimated Savings: $1,000/month
```

---

## Auto-Scaling Optimization

### Auto-Scaling Group Configuration

```python
import boto3

autoscaling = boto3.client('autoscaling')

response = autoscaling.create_auto_scaling_group(
    AutoScalingGroupName='parts-finder-web',
    LaunchTemplate={
        'LaunchTemplateSpecification': {
            'LaunchTemplateId': 'lt-1234567890abcdef0',
            'Version': '$Latest'
        }
    },
    MinSize=2,
    MaxSize=10,
    DesiredCapacity=2,
    DefaultCooldown=300,
    HealthCheckGracePeriod=300,
    HealthCheckType='ELB',
    VPCZoneIdentifier='subnet-12345,subnet-67890',
    TargetGroupARNs=['arn:aws:elasticloadbalancing:us-east-1:123456789012:targetgroup/parts-finder/1234567890abcdef0'],
    Tags=[
        {
            'Key': 'Environment',
            'Value': 'production',
            'PropagateAtLaunch': True
        },
        {
            'Key': 'Application',
            'Value': 'web',
            'PropagateAtLaunch': True
        }
    ]
)
```

### Scaling Policies

#### Target Tracking Policy
```python
response = autoscaling.put_scaling_policy(
    AutoScalingGroupName='parts-finder-web',
    PolicyName='target-cpu-70',
    PolicyType='TargetTrackingScaling',
    TargetTrackingConfiguration={
        'PredefinedMetricSpecification': {
            'PredefinedMetricType': 'ASGAverageCPUUtilization'
        },
        'TargetValue': 70.0,
        'DisableScaleIn': False
    }
)
```

#### Step Scaling Policy
```python
response = autoscaling.put_scaling_policy(
    AutoScalingGroupName='parts-finder-web',
    PolicyName='step-scaling',
    PolicyType='StepScaling',
    ScalingAdjustment=2,
    AdjustmentType='ChangeInCapacity',
    Cooldown=300,
    MetricAggregationType='Average',
    StepAdjustments=[
        {
            'MetricIntervalLowerBound': 0,
            'ScalingAdjustment': 1
        },
        {
            'MetricIntervalLowerBound': 10,
            'ScalingAdjustment': 2
        },
        {
            'MetricIntervalLowerBound': 20,
            'ScalingAdjustment': 3
        }
    ]
)
```

### Scheduled Scaling

```python
# Scale out during business hours
response = autoscaling.put_scheduled_update_group_action(
    AutoScalingGroupName='parts-finder-web',
    ScheduledActionName='scale-out-morning',
    Recurrence='0 9 * * 1-5',  # 9 AM UTC, Mon-Fri
    MinSize=4,
    MaxSize=10,
    DesiredCapacity=4
)

# Scale in after business hours
response = autoscaling.put_scheduled_update_group_action(
    AutoScalingGroupName='parts-finder-web',
    ScheduledActionName='scale-in-evening',
    Recurrence='0 18 * * 1-5',  # 6 PM UTC, Mon-Fri
    MinSize=2,
    MaxSize=10,
    DesiredCapacity=2
)
```

---

## Instance Type Selection

### Instance Family Selection Guide

| Use Case | Recommended Family | Example Types |
|----------|-------------------|---------------|
| Web Servers | General Purpose | t3, m5 |
| API Servers | General Purpose | t3, m5 |
| Application Servers | General Purpose | m5 |
| Database Servers | Memory Optimized | r5, r6g |
| Cache Servers | Memory Optimized | r5, r6g |
| Build Agents | Compute Optimized | c5, c6g |
| Batch Processing | Compute Optimized | c5, c6g |
| Machine Learning | Accelerated | p3, p4 |

### Instance Type Decision Tree

```
Is the workload CPU-intensive?
├─ Yes → Use Compute Optimized (c5, c6g)
└─ No
   └─ Is the workload memory-intensive?
      ├─ Yes → Use Memory Optimized (r5, r6g)
      └─ No → Use General Purpose (t3, m5)
```

### CPU Credit Balance (T3 Instances)

Monitor CPU credit balance for T3 instances:

```bash
# Get CPU credit balance
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 \
  --metric-name CPUCreditBalance \
  --dimensions Name=InstanceId,Value=i-1234567890abcdef0 \
  --start-time $(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Average,Minimum
```

**Warning Signs:**
- Balance consistently below 100 credits
- Balance decreasing trend
- CPU burst exhaustion

**Action:**
- Upgrade to larger T3 instance
- Switch to M5 instance family (unlimited CPU)

---

## Monitoring and Metrics

### Key Metrics to Monitor

1. **CPU Utilization**
   ```python
   # Average over 7 days
   avg_cpu = get_metric_average('CPUUtilization', 7)
   ```

2. **CPU Credit Balance** (T3 instances)
   ```python
   # Minimum over 7 days
   min_credits = get_metric_minimum('CPUCreditBalance', 7)
   ```

3. **Network I/O**
   ```python
   # Average network in/out
   avg_net_in = get_metric_average('NetworkIn', 7)
   avg_net_out = get_metric_average('NetworkOut', 7)
   ```

4. **Disk I/O** (EBS)
   ```python
   # Average disk read/write
   avg_disk_read = get_metric_average('DiskReadBytes', 7)
   avg_disk_write = get_metric_average('DiskWriteBytes', 7)
   ```

### CloudWatch Dashboard Queries

```
# Average CPU utilization by instance type
avg by (instance_type) (aws_ec2_cpuutilization)

# CPU credit balance warning
aws_ec2_cpucreditbalance < 100

# Instance count by environment
count by (environment, instance_type) (aws_ec2_instances)
```

---

## Automation Scripts

### Automated Right-Sizing Script

```python
#!/usr/bin/env python3
"""
Automated EC2 Right-Sizing Script
Analyzes utilization and recommends instance type changes
"""

import boto3
import math

def analyze_instance(instance_id):
    """Analyze instance and recommend right-sizing"""
    ec2 = boto3.client('ec2')
    cw = boto3.client('cloudwatch')

    # Get instance details
    instance = ec2.describe_instances(InstanceIds=[instance_id])
    instance_type = instance['Reservations'][0]['Instances'][0]['InstanceType']
    tags = {tag['Key']: tag['Value']
            for tag in instance['Reservations'][0]['Instances'][0].get('Tags', [])}

    # Get utilization metrics
    end_time = datetime.now()
    start_time = end_time - timedelta(days=30)

    cpu_metrics = cw.get_metric_statistics(
        Namespace='AWS/EC2',
        MetricName='CPUUtilization',
        Dimensions=[{'Name': 'InstanceId', 'Value': instance_id}],
        StartTime=start_time,
        EndTime=end_time,
        Period=3600 * 24,
        Statistics=['Average', 'Maximum']
    )

    avg_cpu = sum(m['Average'] for m in cpu_metrics['Datapoints']) / len(cpu_metrics['Datapoints'])
    max_cpu = max(m['Maximum'] for m in cpu_metrics['Datapoints'])

    # Generate recommendation
    if avg_cpu < 30 and tags.get('Environment') != 'production':
        recommended_type = downsize_instance(instance_type, 2)
        action = 'downsize'
    elif avg_cpu > 80:
        recommended_type = upgrade_instance(instance_type, 1)
        action = 'upgrade'
    else:
        recommended_type = instance_type
        action = 'no_change'

    return {
        'instance_id': instance_id,
        'current_type': instance_type,
        'avg_cpu': round(avg_cpu, 2),
        'max_cpu': round(max_cpu, 2),
        'recommended_type': recommended_type,
        'action': action
    }

def downsize_instance(current_type, levels):
    """Downsize instance by N levels"""
    size_order = ['nano', 'micro', 'small', 'medium', 'large', 'xlarge', '2xlarge', '4xlarge']

    for size in reversed(size_order):
        if size in current_type:
            current_index = size_order.index(size)
            new_index = max(0, current_index - levels)
            new_size = size_order[new_index]
            return current_type.replace(size, new_size)

    return current_type

if __name__ == '__main__':
    # Analyze all running instances
    ec2 = boto3.client('ec2')
    instances = ec2.describe_instances(
        Filters=[{'Name': 'instance-state-name', 'Values': ['running']}]
    )

    recommendations = []
    for reservation in instances['Reservations']:
        for instance in reservation['Instances']:
            instance_id = instance['InstanceId']
            rec = analyze_instance(instance_id)
            if rec['action'] != 'no_change':
                recommendations.append(rec)

    print("Right-Sizing Recommendations:")
    print("=" * 60)
    for rec in recommendations:
        print(f"\n{rec['instance_id']}")
        print(f"  Current: {rec['current_type']} (CPU: {rec['avg_cpu']}%)")
        print(f"  Recommended: {rec['recommended_type']}")
        print(f"  Action: {rec['action']}")
```

### Scheduled Instance Start/Stop

```bash
#!/bin/bash
# Stop dev instances after hours

INSTANCE_IDS=$(aws ec2 describe-instances \
  --filters "Name=tag:Environment,Values=development" \
            "Name=instance-state-name,Values=running" \
  --query "Reservations[*].Instances[*].InstanceId" \
  --output text)

for INSTANCE_ID in $INSTANCE_IDS; do
  echo "Stopping $INSTANCE_ID"
  aws ec2 stop-instances --instance-ids $INSTANCE_ID
done
```

---

## Summary and Checklist

### Optimization Checklist

- [ ] Analyze utilization for all instances (30 days minimum)
- [ ] Right-size instances with <30% utilization
- [ ] Purchase Reserved Instances for baseline capacity (70% coverage)
- [ ] Implement Spot instances for dev/staging
- [ ] Configure auto-scaling groups for all web/API tiers
- [ ] Set up scheduled scaling for business hours
- [ ] Configure CloudWatch alarms for CPU credit balance
- [ ] Implement graceful shutdown for Spot instances
- [ ] Tag all instances with cost allocation tags
- [ ] Review and update quarterly

### Expected Savings

| Optimization | Monthly Savings | Implementation Effort |
|--------------|-----------------|----------------------|
| Instance Right-Sizing | $2,000 | Low |
| Reserved Instances | $2,500 | Low |
| Spot Instances (dev/staging) | $500 | Medium |
| Auto-Scaling Optimization | $1,000 | Medium |
| **Total** | **$6,000** | - |

**Document Version**: 1.0
**Last Updated**: 2026-01-22
**Maintained By**: FinOps Team
