# FinOps Cost Optimization Platform

This repository contains the comprehensive cost optimization infrastructure for the Parts Business Finder 2026 platform. It provides tools, configurations, and documentation for managing and optimizing cloud costs to achieve 40-60% reduction in monthly spending.

## 📊 Overview

**Current Monthly Cost:** $15,000
**Target Monthly Cost:** $9,000 (40% reduction)
**Estimated Savings:** $6,000-15,000/month

### Project Structure

```
parts-finder-finops/
├── config/
│   ├── cost-allocation-tags.json    # Mandatory cost tagging strategy
│   └── budget-configs.json        # Budget definitions and thresholds
├── scripts/
│   ├── analyze-costs.py            # Cost analysis and reporting
│   ├── find-unused-resources.py    # Detect unused AWS resources
│   ├── auto-cleanup.py            # Automated resource cleanup
│   └── check-cost-tags.py        # Validate cost tags in IaC
├── monitoring/
│   ├── cost-dashboard.json         # Grafana dashboard configuration
│   └── cost-alerts.json           # Alert rules and policies
├── docs/
│   ├── COST-OPTIMIZATION.md       # Comprehensive cost optimization guide
│   ├── EC2-OPTIMIZATION.md       # EC2 instance optimization
│   ├── DATABASE-COST.md          # Database cost optimization
│   ├── STORAGE-OPTIMIZATION.md    # Storage cost optimization
│   ├── NETWORKING-COSTS.md       # Networking cost optimization
│   └── COST-MONITORING.md       # Monitoring and dashboard setup
└── .github/workflows/
    └── cost-check.yml            # CI/CD cost verification
```

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- AWS CLI configured with appropriate credentials
- Docker (for monitoring stack)

### 1. Install Dependencies

```bash
# Install Python dependencies
pip install boto3 pandas matplotlib
```

### 2. Run Cost Analysis

```bash
# Analyze costs for last 6 months
python scripts/analyze-costs.py \
  --start-date 2025-07-22 \
  --end-date 2026-01-22 \
  --output json > cost-analysis.json
```

### 3. Find Unused Resources

```bash
# Find all unused resources
python scripts/find-unused-resources.py \
  --resource-type all \
  --output json > unused-resources.json
```

### 4. Preview Cleanup (Dry Run)

```bash
# Preview what would be cleaned up
python scripts/auto-cleanup.py \
  --dry-run \
  --environment development
```

### 5. Deploy Monitoring Stack

```bash
# Deploy Prometheus, Grafana, Alert Manager
docker-compose up -d

# Import Grafana dashboard
curl -X POST http://localhost:3000/api/dashboards/db \
  -H "Content-Type: application/json" \
  -u admin:admin \
  -d @monitoring/cost-dashboard.json
```

## 📚 Documentation

### Cost Optimization Guides

| Document | Description |
|----------|-------------|
| [COST-OPTIMIZATION.md](docs/COST-OPTIMIZATION.md) | Comprehensive guide covering all aspects of cost optimization |
| [EC2-OPTIMIZATION.md](docs/EC2-OPTIMIZATION.md) | EC2 instance right-sizing, RIs, and Spot instances |
| [DATABASE-COST.md](docs/DATABASE-COST.md) | RDS, DynamoDB, and ElastiCache optimization |
| [STORAGE-OPTIMIZATION.md](docs/STORAGE-OPTIMIZATION.md) | S3 lifecycle policies, EBS optimization |
| [NETWORKING-COSTS.md](docs/NETWORKING-COSTS.md) | Data transfer, load balancers, NAT gateway optimization |
| [COST-MONITORING.md](docs/COST-MONITORING.md) | Monitoring stack setup and dashboard configuration |

## 🎯 Optimization Roadmap

### Phase 1: Immediate (Week 1-2) - $3,000-5,000 savings
- [x] Right-size EC2 instances
- [x] Purchase Reserved Instances
- [x] Enable S3 Intelligent-Tiering
- [x] Implement cost allocation tags
- [x] Optimize NAT gateways

### Phase 2: Short-term (Week 3-4) - $2,000-3,000 savings
- [x] Implement S3 lifecycle policies
- [x] Optimize CloudWatch logging
- [x] Consolidate load balancers
- [x] Optimize database instances
- [x] Implement cost budgets and alerts

### Phase 3: Medium-term (Month 2) - $1,000-2,000 savings
- [ ] Evaluate serverless alternatives
- [ ] Optimize networking (VPC endpoints)
- [ ] Consolidate monitoring tools
- [ ] Archive old data
- [ ] Implement auto-scaling optimizations

### Phase 4: Long-term (Month 3+) - $2,000-5,000 savings
- [ ] Consider commitment discounts
- [ ] Evaluate multi-region optimization
- [ ] Implement finops practices
- [ ] Continuous optimization cycles

## 🏷️ Cost Allocation Tags

All AWS resources must have the following mandatory tags:

| Tag | Description | Values |
|-----|-------------|---------|
| `Environment` | Deployment environment | `production`, `staging`, `development` |
| `Project` | Project name | `parts-finder`, `crm-integration` |
| `Cost-Center` | Department/team | `engineering`, `operations` |
| `Owner` | Resource owner | Email or team name |
| `Application` | Application component | `api`, `web`, `worker` |
| `Module` | Feature module | `leads`, `deals`, `auth` |

See [config/cost-allocation-tags.json](config/cost-allocation-tags.json) for full details.

## 💰 Budgets

| Budget | Limit | Alerts |
|--------|-------|---------|
| Total Monthly | $15,000 | 80%, 95%, 100% |
| Compute | $5,000 | 75%, 90% |
| Database | $3,000 | 75%, 90% |
| Storage | $1,000 | 80%, 95% |
| Networking | $2,000 | 80%, 95% |
| Development | $2,000 | 85% |
| Staging | $3,000 | 85% |
| Production | $10,000 | 70%, 85% |

See [config/budget-configs.json](config/budget-configs.json) for full details.

## 📈 Monitoring

### Grafana Dashboard

Access at: `http://localhost:3000`

**Key Panels:**
- Total Monthly Cost
- Daily Cost Trend
- Cost by Service
- Cost by Environment
- Budget Utilization
- Reserved vs On-Demand
- Cost per Transaction/User

### CloudWatch Alarms

Pre-configured alerts for:
- Budget utilization thresholds
- Cost anomalies and spikes
- Low resource utilization
- Untagged resources

## 🔧 Automation

### Cost Analysis Script

```bash
python scripts/analyze-costs.py [OPTIONS]

Options:
  --start-date DATE    Start date (YYYY-MM-DD)
  --end-date DATE      End date (YYYY-MM-DD)
  --region REGION      AWS region (default: us-east-1)
  --tag KEY           Analyze costs by tag
  --output FORMAT      Output format: json or text
```

### Unused Resources Script

```bash
python scripts/find-unused-resources.py [OPTIONS]

Options:
  --region REGION              AWS region (default: us-east-1)
  --resource-type TYPE        ec2, ebs, rds, lambda, s3, snapshots, all
  --output FORMAT             Output format: json or text
```

### Auto Cleanup Script

```bash
python scripts/auto-cleanup.py [OPTIONS]

Options:
  --region REGION              AWS region (default: us-east-1)
  --environment ENV          Target environment
  --resource-type TYPE        Resource type to clean
  --dry-run                 Preview changes (recommended first)
  --live                     Make actual changes
  --require-approval         Require approval before actions
```

## 🔍 CI/CD Integration

The GitHub workflow [`.github/workflows/cost-check.yml`](.github/workflows/cost-check.yml) automatically:

1. **Checks cost allocation tags** on all infrastructure changes
2. **Estimates cost impact** of Terraform changes
3. **Identifies optimization opportunities**
4. **Detects unused resources**

Pull requests receive automated comments with:
- Tag compliance status
- Cost impact estimates
- Optimization recommendations
- Unused resource warnings

## 📊 Expected Savings

| Optimization | Monthly Savings | Priority |
|--------------|-----------------|-----------|
| EC2 Right-Sizing | $2,000 | High |
| Reserved Instances | $2,500 | High |
| S3 Lifecycle Policies | $400 | Medium |
| CloudWatch Optimization | $500 | Medium |
| Database Right-Sizing | $500 | Medium |
| NAT Gateway Optimization | $200 | Medium |
| Data Transfer Optimization | $100 | Low |
| Load Balancer Consolidation | $50 | Low |
| **Total** | **$6,250** | - |

## 🤝 Contributing

1. Ensure all infrastructure code follows cost optimization best practices
2. Include cost allocation tags on all AWS resources
3. Run cost analysis before and after changes
4. Review optimization guides for specific services

## 📞 Support

- **FinOps Team**: finops@partsfinder.com
- **Engineering Team**: engineering@partsfinder.com
- **Documentation**: https://docs.partsfinder.com/costs
- **Issues**: https://github.com/partsfinder/finops/issues

## 📄 License

Internal Use - Parts Finder Inc.

---

**Last Updated:** January 22, 2026
**Maintained By:** FinOps Team
