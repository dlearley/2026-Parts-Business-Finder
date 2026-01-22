# Cost Optimization Guide - Parts Business Finder Platform

## Overview

This guide provides a comprehensive approach to managing and optimizing cloud costs for the Parts Business Finder platform. Implementing these strategies can achieve **40-60% cost reduction** while maintaining or improving performance.

## Table of Contents

1. [Cost Optimization Principles](#cost-optimization-principles)
2. [Current State Assessment](#current-state-assessment)
3. [Optimization Roadmap](#optimization-roadmap)
4. [Quick Wins](#quick-wins)
5. [Long-term Strategy](#long-term-strategy)
6. [Governance and Policies](#governance-and-policies)
7. [Tools and Automation](#tools-and-automation)
8. [Monitoring and Reporting](#monitoring-and-reporting)

---

## Cost Optimization Principles

### FinOps Framework

Our cost optimization approach follows the FinOps framework with three phases:

1. **Inform**: Gain visibility into cloud costs and usage
2. **Optimize**: Implement cost-saving measures
3. **Operate**: Maintain cost efficiency through ongoing governance

### Core Principles

- **Cost Awareness**: Every team member understands the cost impact of their decisions
- **Shared Responsibility**: Engineering, Operations, and Finance collaborate on cost management
- **Data-Driven Decisions**: Use metrics and analytics to guide optimization efforts
- **Continuous Improvement**: Cost optimization is an ongoing process, not a one-time project
- **Balanced Approach**: Optimize for cost while maintaining performance and reliability

---

## Current State Assessment

### Cost Breakdown by Service

```
Compute (EC2, Lambda, EKS):       ~45%   ($6,750)
Database (RDS, DynamoDB):          ~20%   ($3,000)
Storage (S3, EBS, EFS):            ~15%   ($2,250)
Networking (VPC, CloudFront):      ~10%   ($1,500)
CDN:                                ~5%   ($750)
Monitoring & Logging:                ~5%   ($750)
─────────────────────────────────────────────
Total Monthly Cost:                $15,000
```

### Key Metrics

| Metric | Current | Target | Status |
|--------|---------|--------|--------|
| Monthly Cost | $15,000 | $9,000 | ⚠️ 40% above target |
| Cost per Transaction | $0.15 | $0.08 | ⚠️ 87% above target |
| Cost per User | $12.50 | $7.00 | ⚠️ 78% above target |
| Reserved Instance Coverage | 0% | 70% | ❌ Not implemented |
| Cost Variance | ±15% | <5% | ⚠️ High variance |

---

## Optimization Roadmap

### Phase 1: Immediate Actions (Week 1-2)
**Target Savings: $3,000-5,000/month**

- [ ] Right-size EC2 instances
  - Identify instances with <30% CPU utilization
  - Downsize t3.2xlarge → t3.large for dev/staging
  - Estimated savings: $2,000/month

- [ ] Purchase Reserved Instances
  - Reserve 70% of baseline compute capacity
  - 1-year RIs for production workloads
  - Estimated savings: $2,500/month

- [ ] Enable S3 Intelligent-Tiering
  - Apply to buckets with mixed access patterns
  - Estimated savings: $200/month

- [ ] Implement cost allocation tags
  - Tag all existing resources
  - Enforce tagging via IAM policy
  - Enable cost attribution

- [ ] Optimize NAT Gateways
  - Use VPC endpoints for S3, DynamoDB
  - Estimated savings: $100/month

### Phase 2: Short-term Optimizations (Week 3-4)
**Target Savings: $2,000-3,000/month**

- [ ] Implement S3 lifecycle policies
  - Archive to Glacier Deep Archive after 365 days
  - Estimated savings: $500/month

- [ ] Optimize CloudWatch logging
  - Filter debug logs in non-production
  - Set 30-day retention
  - Estimated savings: $500/month

- [ ] Consolidate load balancers
  - Merge redundant ALBs
  - Estimated savings: $200/month

- [ ] Right-size RDS instances
  - Review CPU/memory utilization
  - Downsize under-utilized databases
  - Estimated savings: $800/month

- [ ] Implement cost budgets and alerts
  - Set up AWS Budgets for all categories
  - Configure SNS notifications

### Phase 3: Medium-term Optimizations (Month 2)
**Target Savings: $1,000-2,000/month**

- [ ] Evaluate serverless alternatives
  - Migrate batch jobs to Lambda
  - Estimated savings: $500/month

- [ ] Optimize networking
  - Implement VPC endpoints for AWS services
  - Estimated savings: $300/month

- [ ] Consolidate monitoring tools
  - Evaluate DataDog vs. Prometheus/Grafana
  - Estimated savings: $500/month

- [ ] Archive old data
  - Move historical data to Glacier
  - Estimated savings: $200/month

- [ ] Implement auto-scaling optimizations
  - Fine-tune scaling policies
  - Use Spot instances where appropriate

### Phase 4: Long-term Strategy (Month 3+)
**Target Savings: $2,000-5,000/month**

- [ ] Commitment discounts
  - Evaluate Compute Savings Plans
  - Estimated additional savings: $1,000/month

- [ ] Multi-region optimization
  - Evaluate cross-region usage
  - Consolidate where possible

- [ ] Continuous FinOps practices
  - Weekly cost reviews
  - Monthly optimization cycles
  - Quarterly architecture reviews

- [ ] Data lifecycle management
  - Automated data archival
  - Smart tiering implementation

**Total Estimated Savings: $8,000-15,000/month (53-100% reduction)**

---

## Quick Wins

### 1. Stop Non-Production Resources After Hours
```bash
# Stop dev instances at 7 PM EST
aws ec2 stop-instances \
  --instance-ids $(aws ec2 describe-instances \
    --filters "Name=tag:Environment,Values=development" \
    --query "Reservations[*].Instances[*].InstanceId" \
    --output text)
```

**Estimated Savings: $500/month**

### 2. Delete Old Snapshots
```bash
# Delete snapshots older than 90 days
aws ec2 describe-snapshots \
  --owner-ids $(aws sts get-caller-identity --query Account --output text) \
  --query "Snapshots[?StartTime<='$(date -u -d '90 days ago' +%Y-%m-%d)'].SnapshotId" \
  --output text | xargs -I {} aws ec2 delete-snapshot --snapshot-id {}
```

**Estimated Savings: $200/month**

### 3. Enable S3 Lifecycle Policies
```json
{
  "Rules": [
    {
      "Id": "ArchiveToGlacier",
      "Status": "Enabled",
      "Filter": {"Prefix": "data/"},
      "Transitions": [
        {"Days": 30, "StorageClass": "INTELLIGENT_TIERING"},
        {"Days": 90, "StorageClass": "STANDARD_IA"},
        {"Days": 365, "StorageClass": "DEEP_ARCHIVE"}
      ]
    }
  ]
}
```

**Estimated Savings: $300/month**

### 4. Remove Unused Security Groups
```bash
# Identify unused security groups
aws ec2 describe-network-interfaces \
  --query 'NetworkInterfaces[*].Groups[*].GroupId' \
  --output text | sort -u > used_groups.txt

aws ec2 describe-security-groups \
  --query 'SecurityGroups[*].GroupId' \
  --output text | sort -u > all_groups.txt

comm -13 used_groups.txt all_groups.txt
```

**Estimated Savings: $50/month (indirect via cleanup)**

### 5. Optimize CloudWatch Logs
```bash
# Set 30-day retention on all log groups
for group in $(aws logs describe-log-groups --query "logGroups[*].logGroupName" --output text); do
  aws logs put-retention-policy --log-group-name $group --retention-in-days 30
done
```

**Estimated Savings: $500/month**

---

## Long-term Strategy

### Infrastructure as Code (IaC)

Implement Terraform for all infrastructure with cost-tracking variables:

```hcl
variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.large"

  validation {
    condition     = contains(["t3.small", "t3.medium", "t3.large", "t3.xlarge"], var.instance_type)
    error_message = "Instance type must be in the approved list for cost optimization."
  }
}

variable "enable_cost_tracking" {
  description = "Enable detailed cost monitoring"
  type        = bool
  default     = true
}

resource "aws_instance" "app" {
  instance_type          = var.instance_type
  monitoring             = var.enable_cost_tracking
  tags = {
    Name        = "parts-finder-app"
    Environment = var.environment
    Cost-Center = var.cost_center
    AutoShutdown = var.environment == "development" ? "true" : "false"
  }
}
```

### Automated Cost Controls

1. **Auto-shutdown schedules**
   ```bash
   # Cron job to stop dev instances
   0 19 * * 1-5 /opt/scripts/stop-dev-instances.sh
   0 8 * * 1-5 /opt/scripts/start-dev-instances.sh
   ```

2. **Instance type limits**
   - Enforce maximum instance type per environment
   - Require approval for large instance types

3. **Budget enforcement**
   - Auto-scale down when budget threshold approached
   - Block new deployments when over budget

### Reserved Instance Strategy

- **Baseline Analysis**: Determine steady-state usage over 90 days
- **Purchase Plan**:
  - 70% of baseline as 1-year Reserved Instances
  - 30% as 3-year Reserved Instances for highly stable workloads
- **Utilization Target**: >80% utilization of purchased RIs

---

## Governance and Policies

### Mandatory Cost Allocation Tags

All resources MUST have the following tags:

| Tag | Values | Description |
|-----|--------|-------------|
| Environment | production, staging, development | Deployment environment |
| Project | parts-finder, crm-integration | Project name |
| Cost-Center | engineering, operations | Department/team |
| Owner | team@partsfinder.com | Resource owner |
| Application | api, web, worker | Application component |
| Module | leads, deals, auth | Feature module |

### Approval Workflows

1. **Reserved Instance Purchase**
   - Requires: FinOps team approval
   - Threshold: >$1,000 commitment
   - SLA: 2 business days

2. **Large Instance Types**
   - Requires: Engineering lead approval
   - Threshold: >= 4xlarge
   - SLA: 1 business day

3. **Budget Exceptions**
   - Requires: CTO approval
   - Threshold: >10% over budget
   - SLA: 1 business day

### Cost Review Meetings

- **Weekly**: Engineering + FinOps team (30 min)
  - Review cost trends
  - Address anomalies
  - Track optimization progress

- **Monthly**: All cost center owners (1 hour)
  - Review cost allocation reports
  - Identify optimization opportunities
  - Plan upcoming changes

- **Quarterly**: Executive review (1 hour)
  - Strategic cost optimization
  - Budget planning
  - Architecture decisions

---

## Tools and Automation

### Cost Analysis Scripts

We provide several Python scripts for cost management:

1. **`scripts/analyze-costs.py`**
   ```bash
   # Analyze last 6 months of costs
   python scripts/analyze-costs.py --start-date 2025-07-22 --output json

   # Analyze costs by environment tag
   python scripts/analyze-costs.py --tag Environment --output text
   ```

2. **`scripts/find-unused-resources.py`**
   ```bash
   # Find all unused resources
   python scripts/find-unused-resources.py --resource-type all

   # Find unused EC2 instances only
   python scripts/find-unused-resources.py --resource-type ec2 --output text
   ```

3. **`scripts/auto-cleanup.py`**
   ```bash
   # Dry run cleanup (recommended first)
   python scripts/auto-cleanup.py --dry-run --environment development

   # Live cleanup (after review)
   python scripts/auto-cleanup.py --live --environment development
   ```

### Monitoring Dashboards

- **Grafana Dashboard**: `monitoring/cost-dashboard.json`
  - Real-time cost tracking
  - Cost trends and breakdowns
  - Budget utilization
  - Cost per transaction/user

- **CloudWatch Dashboards**
  - Service-specific cost monitoring
  - Custom metrics for unique KPIs

### Alert Configuration

- **Cost Alerts**: `monitoring/cost-alerts.json`
  - Budget threshold alerts
  - Cost anomaly detection
  - Resource utilization alerts

---

## Monitoring and Reporting

### Key Performance Indicators

Track these metrics to measure optimization success:

1. **Cost Metrics**
   - Total monthly cost
   - Cost per transaction
   - Cost per user
   - Cost per GB stored

2. **Utilization Metrics**
   - EC2 average CPU utilization
   - Reserved Instance coverage
   - Storage tier distribution
   - Data transfer costs

3. **Efficiency Metrics**
   - Budget variance
   - Cost anomaly detection rate
   - Unused resource count
   - Tag compliance rate

### Reporting Schedule

| Report | Frequency | Audience | Purpose |
|--------|-----------|----------|---------|
| Daily Summary | Daily | FinOps Team | Quick check on costs |
| Weekly Trends | Weekly | Engineering Leads | Track progress |
| Monthly Report | Monthly | All Teams | Cost attribution |
| Quarterly Review | Quarterly | Executives | Strategic planning |

### Cost Report Template

```markdown
# Monthly Cost Report - October 2026

## Summary
- **Total Cost**: $9,500 (-37% vs. September)
- **Budget Variance**: +5% ($500 over budget)
- **Top Cost Driver**: EC2 ($4,200)

## Cost by Service
- Compute: $4,200 (44%)
- Database: $2,100 (22%)
- Storage: $1,200 (13%)
- Networking: $1,000 (11%)
- Other: $1,000 (10%)

## Cost by Environment
- Production: $6,500 (68%)
- Staging: $1,800 (19%)
- Development: $1,200 (13%)

## Optimization Progress
- ✅ EC2 right-sizing: $1,200 saved
- ✅ Reserved Instances: $2,500 saved
- ⏳ S3 lifecycle: In progress

## Action Items
- Review staging environment costs (over budget)
- Plan Reserved Instance purchases for Q1
- Implement Lambda cost optimization
```

---

## Best Practices

### Development Environment

1. **Use smaller instance types**
   - Development: t3.small, t3.medium
   - Testing: t3.medium, t3.large

2. **Auto-shutdown**
   - Stop instances after business hours
   - Use Spot instances for non-critical workloads

3. **Minimal storage**
   - Use ephemeral storage when possible
   - Archive old build artifacts

### Staging Environment

1. **Production-like sizing**
   - Use 50-70% of production capacity
   - Enable auto-scaling for testing

2. **Cost monitoring**
   - Set alerts for unusual cost spikes
   - Review costs weekly

### Production Environment

1. **Reserved Instances**
   - Cover 70% of baseline capacity
   - Use on-demand for scaling

2. **High availability**
   - Multi-AZ for critical components
   - Use Spot for non-critical workloads

3. **Performance optimization**
   - Optimize for cost AND performance
   - Monitor impact of cost changes

---

## Getting Help

### Resources

- **FinOps Team**: finops@partsfinder.com
- **Engineering Team**: engineering@partsfinder.com
- **Cost Documentation**: https://docs.partsfinder.com/costs
- **Runbook Repository**: https://github.com/partsfinder/runbooks

### Escalation Path

1. **Cost Anomalies**: Contact FinOps team
2. **Budget Overages**: Contact Cost Center owner
3. **Optimization Questions**: Contact Engineering team
4. **Critical Issues**: Contact CTO directly

---

## Appendix

### Cost Calculation Examples

**EC2 Instance Cost Calculation**
```
Instance: t3.large (2 vCPU, 8 GB RAM)
Region: us-east-1
On-Demand: $0.0832/hour × 730 hours = $60.74/month
Reserved (1-year): $0.04/hour × 730 hours = $29.20/month
Savings: $31.54/month (52%)
```

**S3 Storage Cost Calculation**
```
Data: 1 TB
Standard S3: $0.023/GB × 1024 GB = $23.55/month
Intelligent-Tiering: $0.0125/GB × 1024 GB = $12.80/month
Glacier Deep Archive: $0.00099/GB × 1024 GB = $1.01/month
```

**Lambda Cost Calculation**
```
Invocations: 1,000,000/month
Memory: 512 MB
Duration: 500ms average

Duration cost: (512/1024) × 0.5 × 1,000,000 × $0.0000166667 = $4.17
Request cost: 1,000,000 × $0.20 / 1,000,000 = $0.20
Total: $4.37/month
```

### Glossary

- **Reserved Instance (RI)**: Pre-purchased capacity at discounted rates
- **Spot Instance**: Spare AWS capacity at 70-90% discount (interruptible)
- **Intelligent-Tiering**: S3 storage class that automatically optimizes costs
- **Glacier**: AWS archival storage with retrieval delays
- **Cost Explorer**: AWS tool for analyzing costs
- **FinOps**: Cloud financial operations management

---

**Document Version**: 1.0
**Last Updated**: 2026-01-22
**Maintained By**: FinOps Team
**Review Schedule**: Quarterly
