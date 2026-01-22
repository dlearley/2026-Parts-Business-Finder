# Networking Cost Optimization Guide

## Overview

This guide provides comprehensive strategies for optimizing networking costs in Parts Business Finder platform. Networking costs typically account for 10-15% of total cloud costs, primarily driven by data transfer.

## Table of Contents

1. [Network Services Overview](#network-services-overview)
2. [Data Transfer Optimization](#data-transfer-optimization)
3. [Load Balancer Optimization](#load-balancer-optimization)
4. [NAT Gateway Optimization](#nat-gateway-optimization)
5. [CDN Optimization](#cdn-optimization)
6. [Monitoring and Metrics](#monitoring-and-metrics)
7. [Automation Scripts](#automation-scripts)

---

## Network Services Overview

### Current Network Infrastructure

```
Data Transfer Patterns:
- Inbound from internet: ~200 GB/month
- Outbound to internet: ~5 TB/month
- Cross-region: ~500 GB/month
- Same-region VPC: ~2 TB/month
- CloudFront: ~3 TB/month

Components:
- Application Load Balancer (ALB): 2 units
- Network Load Balancer (NLB): 1 unit
- NAT Gateways: 3 (1 per AZ)
- CloudFront: 1 distribution
- VPC: 2 (production, staging)
- Direct Connect: Not configured
```

### Cost Breakdown

| Service | Monthly Cost | Percentage |
|---------|-------------|------------|
| Internet Egress | $450 | 45% |
| CloudFront | $255 | 25% |
| Cross-Region Transfer | $10 | 1% |
| Load Balancers | $48 | 5% |
| NAT Gateways | $96 | 10% |
| VPC Peering | $50 | 5% |
| **Total** | **$2,000** | **100%** |

### AWS Data Transfer Pricing

| Transfer Type | Cost | Notes |
|---------------|------|-------|
| Inbound (Internet) | $0.00 | Free |
| Outbound (Internet, first 100 GB) | $0.00 | Free |
| Outbound (Internet, 100 GB - 10 TB) | $0.09/GB | Standard rate |
| Outbound (Internet, 10 TB - 50 TB) | $0.085/GB | Tiered pricing |
| Cross-Region (AWS) | $0.02/GB | Per region pair |
| Same-Region (VPC) | $0.00 | Free |
| CloudFront | $0.085/GB | First 10 TB |
| CloudFront (10-50 TB) | $0.07/GB | Tiered pricing |
| NAT Gateway | $0.045/GB + $32/month | Per NAT gateway |

---

## Data Transfer Optimization

### Keep Traffic Within Same Region

Cross-region transfer costs $0.02/GB, while same-region is free.

**Example:**
```
Current Architecture:
- Application in us-east-1
- Database in us-west-2
- Data transfer: 500 GB/month
- Cost: 500 GB × $0.02 = $10/month

Optimized Architecture:
- Move database to us-east-1
- Data transfer: 0 GB
- Cost: $0/month
Savings: $10/month
```

**Action Items:**
1. Identify cross-region dependencies
2. Evaluate moving services to same region
3. Use regional data replication instead of real-time cross-region access

### Use CloudFront for Static Content

CloudFront CDN reduces egress costs and improves performance.

**Pricing Comparison:**
```
Direct Internet Egress: $0.09/GB
CloudFront (first 10 TB): $0.085/GB
Savings: $0.005/GB

5 TB/month:
- Direct: 5,000 GB × $0.09 = $450/month
- CloudFront: 5,000 GB × $0.085 = $425/month
Savings: $25/month
```

**Implementation:**

```bash
# Create CloudFront distribution
aws cloudfront create-distribution \
  --distribution-config '{
    "CallerReference": "parts-finder-static",
    "Origins": {
      "Quantity": 1,
      "Items": [{
        "Id": "S3-origin",
        "DomainName": "parts-finder-uploads.s3.amazonaws.com",
        "S3OriginConfig": {}
      }]
    },
    "DefaultCacheBehavior": {
      "TargetOriginId": "S3-origin",
      "ViewerProtocolPolicy": "redirect-to-https",
      "AllowedMethods": {
        "Quantity": 3,
        "Items": ["GET", "HEAD", "OPTIONS"]
      },
      "MinTTL": 0,
      "ForwardedValues": {
        "QueryString": false,
        "Cookies": {"Forward": "none"}
      }
    },
    "Comment": "Static content CDN",
    "Enabled": true,
    "PriceClass": "PriceClass_All"
  }'
```

**Cache Configuration:**

```python
# Cache static content longer
CACHE_CONFIG = {
    'static-assets': {
        'TTL': 86400,  # 24 hours
        'path_patterns': ['/static/*', '/assets/*', '/images/*']
    },
    'api-responses': {
        'TTL': 300,  # 5 minutes
        'path_patterns': ['/api/v1/public/*']
    },
    'html-pages': {
        'TTL': 60,  # 1 minute
        'path_patterns': ['*.html']
    }
}
```

### Implement Compression

Reduce data transfer size with compression.

**Compression Savings:**

| Content Type | Original Size | Compressed Size | Savings |
|--------------|---------------|-----------------|----------|
| HTML | 100 KB | 15 KB | 85% |
| CSS | 50 KB | 8 KB | 84% |
| JS | 200 KB | 60 KB | 70% |
| JSON | 50 KB | 10 KB | 80% |
| Images | 500 KB | 480 KB | 4% |

**Implementation (NGINX):**

```nginx
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_types text/plain text/css text/xml text/javascript
           application/json application/javascript application/xml+rss;
gzip_disable "msie6";
```

**Implementation (Application Level):**

```python
import gzip

def compress_response(data, min_size=1024):
    """Compress response if beneficial"""
    if len(data) > min_size and should_compress(data):
        return gzip.compress(data)
    return data

def should_compress(data):
    """Check if content type is compressible"""
    content_type = get_content_type(data)
    compressible_types = [
        'text/html', 'text/css', 'text/javascript',
        'application/json', 'application/javascript'
    ]
    return any(t in content_type for t in compressible_types)
```

### Optimize API Responses

Reduce API payload size to minimize data transfer.

**Strategies:**

1. **Field Filtering**
   ```python
   def get_lead(lead_id, fields=None):
       query = Lead.query.get(lead_id)
       if fields:
           return query.filter_fields(fields)
       return query
   ```

2. **Pagination**
   ```python
   def get_leads(page=1, per_page=50):
       return Lead.query.paginate(page=page, per_page=per_page)
   ```

3. **Delta Updates**
   ```python
   def get_leads_updated_since(timestamp):
       return Lead.query.filter(Lead.updated_at >= timestamp)
   ```

### Use S3 Transfer Acceleration

For large file uploads, use S3 Transfer Acceleration.

**Cost:**
- Transfer: $0.04-0.08/GB (varies by region)
- Benefit: 50-500% faster uploads

**When to Use:**
- Uploads > 100 GB/month
- Long-distance transfers (> 1,000 miles)
- Time-sensitive uploads

**Implementation:**

```bash
# Enable transfer acceleration
aws s3api put-bucket-accelerate-configuration \
  --bucket parts-finder-uploads \
  --accelerate-configuration Status=Enabled

# Use accelerated endpoint
aws s3 cp large-file.zip s3://parts-finder-uploads/ \
  --endpoint-url http://s3-accelerate.amazonaws.com
```

---

## Load Balancer Optimization

### Load Balancer Types

| Type | Hourly Cost | LCU Cost | Use Case |
|------|-------------|-----------|----------|
| ALB | $0.0225 | $0.008 | HTTP/HTTPS traffic |
| NLB | $0.0225 | $0.006 | TCP/UDP traffic |
| CLB | $0.025 | N/A | Legacy (not recommended) |

### Consolidate Load Balancers

Multiple load balancers increase costs.

**Example:**
```
Current Architecture:
- 3 ALBs (one per service)
- Hourly cost: 3 × $0.0225 = $0.0675/hour
- Monthly cost: $0.0675 × 730 = $49.28/month

Optimized Architecture:
- 1 ALB with path-based routing
- Hourly cost: 1 × $0.0225 = $0.0225/hour
- Monthly cost: $0.0225 × 730 = $16.43/month
Savings: $32.85/month (67%)
```

**Path-Based Routing Configuration:**

```bash
aws elbv2 create-listener \
  --load-balancer-arn arn:aws:elasticloadbalancing:us-east-1:123456789012:loadbalancer/app/parts-finder/1234567890abcdef0 \
  --protocol HTTP \
  --port 80 \
  --default-actions Type=forward,TargetGroupArn=arn:aws:elasticloadbalancing:us-east-1:123456789012:targetgroup/parts-finder-web/1234567890abcdef0

# Add rule for API
aws elbv2 create-rule \
  --listener-arn arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/parts-finder/1234567890abcdef0/1234567890abcdef0 \
  --priority 10 \
  --conditions Field=path-pattern,Values=/api/* \
  --actions Type=forward,TargetGroupArn=arn:aws:elasticloadbalancing:us-east-1:123456789012:targetgroup/parts-finder-api/1234567890abcdef0
```

### Use Appropriate Load Balancer Type

**ALB vs NLB Decision Tree:**

```
Is the traffic HTTP/HTTPS?
├─ Yes → Use ALB
│   └─ Features: Path-based routing, SSL termination, WAF integration
└─ No
   └─ Is high performance required (>1M connections/sec)?
      ├─ Yes → Use NLB
      │   └─ Features: Ultra-low latency, static IP, preserve source IP
      └─ No → Use ALB with TCP listener
```

**Cost Comparison:**

```
Scenario: 1 million requests/day, 500 ms avg response time

ALB:
- LCUs: max(requests/1000, connections/30000, bandwidth/GB)
- Requests: 1M / 1000 = 1,000 LCUs
- Connections: 1M / 30,000 = 33 LCUs
- Bandwidth: 100 GB / 1 GB = 100 LCUs
- Total LCUs: 1,000
- Monthly cost: (730 × $0.0225) + (1,000 × $0.008) = $24.42/month

NLB (if TCP):
- Connections: 1M / 10,000 = 100 LCUs
- Bandwidth: 100 GB / 1 GB = 100 LCUs
- Total LCUs: 200
- Monthly cost: (730 × $0.0225) + (200 × $0.006) = $17.64/month
Savings: $6.78/month (28%)
```

### Optimize LCU Usage

Reduce Load Balancer Unit (LCU) consumption.

**Strategies:**

1. **Enable HTTP/2**
   - Reduces connection count
   - Multiplexes requests

2. **Increase connection timeouts**
   ```bash
   # Configure ALB timeout
   aws elbv2 modify-load-balancer-attributes \
     --load-balancer-arn arn:aws:elasticloadbalancing:us-east-1:123456789012:loadbalancer/app/parts-finder/1234567890abcdef0 \
     --attributes Key=idle_timeout.timeout_seconds,Value=300
   ```

3. **Use connection keep-alive**
   ```nginx
   upstream backend {
       keepalive 100;
       server 10.0.1.10:8080;
   }
   ```

---

## NAT Gateway Optimization

### NAT Gateway Costs

NAT Gateways are expensive: $32/month + $0.045/GB processed

**Example:**
```
3 NAT Gateways (1 per AZ)
- Fixed cost: 3 × $32 = $96/month
- Data processing: 1,000 GB × $0.045 = $45/month
- Total: $141/month
```

### Optimization Strategies

#### 1. Use VPC Endpoints

VPC endpoints provide private access to AWS services without NAT.

**Supported Services:**
- S3
- DynamoDB
- SNS
- SQS
- CloudWatch
- Secrets Manager
- And many more...

**Implementation:**

```bash
# Create VPC endpoint for S3
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-1234567890abcdef0 \
  --service-name com.amazonaws.us-east-1.s3 \
  --vpc-endpoint-type Gateway \
  --route-table-ids rtb-1234567890abcdef0

# Create VPC endpoint for DynamoDB
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-1234567890abcdef0 \
  --service-name com.amazonaws.us-east-1.dynamodb \
  --vpc-endpoint-type Gateway \
  --route-table-ids rtb-1234567890abcdef0
```

**Savings:**
```
S3 traffic through NAT: 200 GB/month
DynamoDB traffic through NAT: 50 GB/month

With VPC endpoints:
- S3 traffic: Free
- DynamoDB traffic: Free
Savings: 250 GB × $0.045 = $11.25/month
```

#### 2. Consolidate NAT Gateways

Use single NAT Gateway in one AZ instead of one per AZ.

**Architecture Change:**
```
Before: 3 NAT Gateways (1 per AZ)
After: 1 NAT Gateway in single AZ
Savings: 2 × $32 = $64/month

Trade-off: Asymmetric routing for return traffic
```

**Implementation:**

```bash
# Delete NAT gateways in AZ2 and AZ3
aws ec2 delete-nat-gateway --nat-gateway-id nat-1234567890abcdef1
aws ec2 delete-nat-gateway --nat-gateway-id nat-1234567890abcdef2

# Update route tables to use NAT in AZ1
aws ec2 replace-route \
  --route-table-id rtb-1234567890abcdef1 \
  --destination-cidr-block 0.0.0.0/0 \
  --nat-gateway-id nat-1234567890abcdef0
```

#### 3. Use NAT Instance for Dev/Staging

For non-production environments, use a NAT instance instead of NAT Gateway.

**Cost Comparison:**

```
NAT Gateway (dev):
- Fixed: $32/month
- Data: 100 GB × $0.045 = $4.50/month
- Total: $36.50/month

NAT Instance (t3.medium):
- Instance: $29.29/month
- Data: $2.00 (through free tier or VPC egress)
- Total: $31.29/month
Savings: $5.21/month (14%)
```

**Trade-offs:**
- NAT instance: Manual scaling, single point of failure
- NAT gateway: Managed, scalable, highly available

**Implementation:**

```bash
# Launch NAT instance
aws ec2 run-instances \
  --image-id ami-0c7217cdde317cfec \
  --instance-type t3.medium \
  --subnet-id subnet-1234567890abcdef0 \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=nat-instance-dev}]'

# Enable IP forwarding (after instance is running)
aws ec2 modify-instance-attribute \
  --instance-id i-1234567890abcdef0 \
  --no-source-dest-check

# Update route table
aws ec2 create-route \
  --route-table-id rtb-1234567890abcdef0 \
  --destination-cidr-block 0.0.0.0/0 \
  --instance-id i-1234567890abcdef0
```

#### 4. Route Private Traffic Directly

For private services that don't need internet access, don't route through NAT.

**Example:**
```
Private services in same VPC should communicate directly,
not through NAT gateway.

Before:
App → NAT → Database

After:
App → Database (direct VPC routing)
```

---

## CDN Optimization

### CloudFront Configuration

#### Cache Behavior Optimization

Configure appropriate cache TTLs:

```python
CACHE_BEHAVIORS = {
    'static-assets': {
        'path': '/static/*',
        'min_ttl': 86400,  # 24 hours
        'max_ttl': 31536000,  # 1 year
        'default_ttl': 604800,  # 1 week
        'compress': True
    },
    'api-cacheable': {
        'path': '/api/v1/public/*',
        'min_ttl': 60,
        'max_ttl': 86400,
        'default_ttl': 300,
        'compress': True
    },
    'dynamic': {
        'path': '/api/v1/*',
        'min_ttl': 0,
        'max_ttl': 0,
        'default_ttl': 0,
        'compress': True
    }
}
```

#### Enable Compression

```bash
# Enable compression for ALB
aws elbv2 modify-load-balancer-attributes \
  --load-balancer-arn $ALB_ARN \
  --attributes Key=routing.http2.enabled,Value=true \
                Key=load_balancing.cross_zone.enabled,Value=true
```

#### Price Class Selection

Choose appropriate price class based on user distribution:

| Price Class | Regions | Cost |
|-------------|----------|------|
| PriceClass_All | All | Full price |
| PriceClass_200 | US, Canada, Europe, India | 94% of price |
| PriceClass_100 | US, Canada, Europe | 85% of price |

```bash
# Update distribution to use cheaper regions
aws cloudweb update-distribution \
  --id E1234567890ABC \
  --default-cache-behavior '{
    "TargetOriginId": "S3-origin",
    "ViewerProtocolPolicy": "redirect-to-https",
    "PriceClass": "PriceClass_100"
  }'
```

#### Signed URLs for Premium Content

Protect premium content while using CDN:

```python
import boto3
from botocore.signers import CloudFrontSigner

def generate_signed_url(url, private_key, key_pair_id, expires=3600):
    """Generate signed CloudFront URL"""
    cf_signer = CloudFrontSigner(key_pair_id, lambda: private_key)

    signed_url = cf_signer.generate_presigned_url(
        url,
        date_less_than=datetime.now() + timedelta(seconds=expires)
    )

    return signed_url
```

### Alternative CDNs

For global audiences, consider hybrid CDN approach:

```
Primary: CloudFront (AWS-integrated)
Secondary: CloudFlare (additional edge locations)

Benefits:
- Better coverage in certain regions
- Competitive pricing
- DDoS protection
```

---

## Monitoring and Metrics

### Key Metrics

1. **Data Transfer by Type**
   ```python
   # Internet egress
   aws cloudwatch get-metric-statistics \
     --namespace AWS/Billing \
     --metric-name EstimatedCharges \
     --dimensions Name=Currency,Value=USD \
     --query 'Datapoints[?contains(Label, `DataTransfer-Out-Bytes`)]'
   ```

2. **CloudFront Request Count**
   ```python
   cw.get_metric_statistics(
       Namespace='AWS/CloudFront',
       MetricName='Requests',
       Dimensions=[{'Name': 'DistributionId', 'Value': 'E1234567890ABC'}],
       StartTime=datetime.now() - timedelta(days=7),
       EndTime=datetime.now(),
       Period=86400,
       Statistics=['Sum']
   )
   ```

3. **NAT Gateway Traffic**
   ```python
   cw.get_metric_statistics(
       Namespace='AWS/NATGateway',
       MetricName='BytesOutToDestination',
       Dimensions=[{'Name': 'NatGatewayId', 'Value': 'nat-1234567890abcdef0'}],
       StartTime=datetime.now() - timedelta(days=7),
       EndTime=datetime.now(),
       Period=86400,
       Statistics=['Sum']
   )
   ```

4. **Load Balancer LCU Usage**
   ```bash
   # Check LCU consumption
   aws elbv2 describe-load-balancer-attributes \
     --load-balancer-arn $ALB_ARN \
     --query 'Attributes[?Key==`consumed.lcus`]'
   ```

### CloudWatch Dashboard Queries

```
# Data transfer by type
sum by (transfer_type) (aws_billing_data_transfer_bytes)

# CloudFront requests
aws_cloudfront_requests

# CloudFront bytes transferred
sum(aws_cloudfront_bytes_downloaded)

# NAT gateway traffic
sum by (nat_gateway_id) (aws_natgateway_bytes_out_to_destination)

# ALB metrics
aws_elbv2_request_count
aws_elbv2_target_response_time_average
```

---

## Automation Scripts

### Network Cost Analyzer

```python
#!/usr/bin/env python3
"""
Analyze network costs and provide optimization recommendations
"""

import boto3
from datetime import datetime, timedelta

def analyze_networking_costs():
    """Analyze networking costs and provide recommendations"""
    ce = boto3.client('ce')
    ec2 = boto3.client('ec2')
    elbv2 = boto3.client('elbv2')

    results = {}

    # Get data transfer costs
    response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': (datetime.now() - timedelta(days=30)).strftime('%Y-%m-%d'),
            'End': datetime.now().strftime('%Y-%m-%d')
        },
        Granularity='MONTHLY',
        Metrics=['UnblendedCost'],
        GroupBy=[{'Type': 'DIMENSION', 'Key': 'USAGE_TYPE'}]
    )

    # Categorize data transfer costs
    data_transfer_costs = {}
    for result in response['ResultsByTime'][0]['Groups']:
        usage_type = result['Keys'][0]
        if 'DataTransfer' in usage_type:
            cost = float(result['Metrics']['UnblendedCost']['Amount'])
            data_transfer_costs[usage_type] = cost

    results['data_transfer'] = data_transfer_costs

    # Analyze NAT gateways
    nat_gateways = ec2.describe_nat_gateways()
    nat_cost = 0
    nat_recommendations = []

    for nat in nat_gateways['NatGateways']:
        nat_id = nat['NatGatewayId']
        state = nat['State']

        if state == 'available':
            # Fixed cost
            nat_cost += 32

            # Get traffic metrics
            cw = boto3.client('cloudwatch')
            traffic_response = cw.get_metric_statistics(
                Namespace='AWS/NATGateway',
                MetricName='BytesOutToDestination',
                Dimensions=[{'Name': 'NatGatewayId', 'Value': nat_id}],
                StartTime=datetime.now() - timedelta(days=30),
                EndTime=datetime.now(),
                Period=86400,
                Statistics=['Sum']
            )

            bytes_out = sum(m['Sum'] for m in traffic_response.get('Datapoints', []))
            gb_out = bytes_out / (1024 ** 3)

            # Check if VPC endpoints could replace NAT traffic
            if gb_out > 50:
                nat_recommendations.append({
                    'nat_id': nat_id,
                    'traffic_gb': round(gb_out, 2),
                    'recommendation': 'Consider VPC endpoints for S3/DynamoDB',
                    'potential_savings': round(gb_out * 0.045 * 0.7, 2)  # Assume 70% can use endpoints
                })

            nat_cost += gb_out * 0.045

    results['nat_gateways'] = {
        'total_cost': round(nat_cost, 2),
        'recommendations': nat_recommendations
    }

    # Analyze load balancers
    load_balancers = elbv2.describe_load_balancers()
    lb_cost = 0
    lb_recommendations = []

    for lb in load_balancers['LoadBalancers']:
        lb_arn = lb['LoadBalancerArn']
        lb_type = lb['Type']
        lb_name = lb['LoadBalancerName']

        # Fixed cost
        if lb_type == 'application':
            lb_cost += 0.0225 * 730  # ~$16.43/month
        elif lb_type == 'network':
            lb_cost += 0.0225 * 730

        # Get LCU usage
        cw = boto3.client('cloudwatch')
        lcus_response = cw.get_metric_statistics(
            Namespace='AWS/ApplicationELB' if lb_type == 'application' else 'AWS/NetworkELB',
            MetricName='ConsumedLCUs',
            Dimensions=[{'Name': 'LoadBalancer', 'Value': lb_name.split('/')[2]}],
            StartTime=datetime.now() - timedelta(days=30),
            EndTime=datetime.now(),
            Period=86400,
            Statistics=['Sum']
        )

        daily_lcus = sum(m['Sum'] for m in lcus_response.get('Datapoints', []))
        avg_lcus = daily_lcus / 30
        lb_cost += avg_lcus * 0.008

        # Check if load balancer can be consolidated
        if avg_lcus < 100:
            lb_recommendations.append({
                'lb_arn': lb_arn,
                'lb_name': lb_name,
                'avg_lcus': round(avg_lcus, 2),
                'recommendation': 'Consider consolidating with another ALB'
            })

    results['load_balancers'] = {
        'total_cost': round(lb_cost, 2),
        'recommendations': lb_recommendations
    }

    return results

if __name__ == '__main__':
    results = analyze_networking_costs()

    print("Network Cost Analysis")
    print("=" * 80)

    print("\nData Transfer Costs:")
    for usage_type, cost in results['data_transfer'].items():
        print(f"  {usage_type}: ${cost:.2f}")

    print(f"\nNAT Gateway Cost: ${results['nat_gateways']['total_cost']:.2f}")
    for rec in results['nat_gateways']['recommendations']:
        print(f"  - {rec['recommendation']}")
        print(f"    NAT: {rec['nat_id']}, Traffic: {rec['traffic_gb']} GB")
        print(f"    Potential Savings: ${rec['potential_savings']:.2f}")

    print(f"\nLoad Balancer Cost: ${results['load_balancers']['total_cost']:.2f}")
    for rec in results['load_balancers']['recommendations']:
        print(f"  - {rec['recommendation']}")
        print(f"    LB: {rec['lb_name']}, Avg LCUs: {rec['avg_lcus']}")
```

---

## Summary and Checklist

### Optimization Checklist

**Data Transfer:**
- [ ] Keep traffic within same region
- [ ] Use CloudFront for static content
- [ ] Implement compression (gzip/brotli)
- [ ] Optimize API response sizes
- [ ] Use S3 Transfer Acceleration for large uploads
- [ ] Enable field filtering and pagination

**Load Balancers:**
- [ ] Consolidate multiple ALBs into single ALB
- [ ] Use appropriate LB type (ALB vs NLB)
- [ ] Enable HTTP/2
- [ ] Configure connection timeouts appropriately
- [ ] Use connection keep-alive

**NAT Gateways:**
- [ ] Implement VPC endpoints for S3 and DynamoDB
- [ ] Consider single NAT gateway for non-critical workloads
- [ ] Use NAT instance for dev/staging
- [ ] Route private traffic directly (not through NAT)

**CDN:**
- [ ] Configure appropriate cache TTLs
- [ ] Enable compression
- [ ] Select appropriate price class
- [ ] Use signed URLs for premium content
- [ ] Monitor cache hit rates

### Expected Savings

| Optimization | Monthly Savings | Implementation Effort |
|--------------|-----------------|----------------------|
| CloudFront for static content | $100 | Low |
| Same-region routing | $20 | Medium |
| Compression | $50 | Low |
| VPC endpoints (S3, DynamoDB) | $50 | Low |
| NAT gateway consolidation | $64 | Medium |
| NAT instance for dev/staging | $10 | Medium |
| Load balancer consolidation | $33 | Medium |
| API response optimization | $100 | High |
| **Total** | **$427** | - |

**Document Version**: 1.0
**Last Updated**: 2026-01-22
**Maintained By**: FinOps Team
