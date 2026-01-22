# Cost Monitoring and Dashboard Setup Guide

## Overview

This guide provides comprehensive instructions for setting up cost monitoring, dashboards, and alerting for the Parts Business Finder platform. Proper monitoring enables proactive cost management and early detection of cost anomalies.

## Table of Contents

1. [Monitoring Architecture](#monitoring-architecture)
2. [Grafana Dashboard Setup](#grafana-dashboard-setup)
3. [Prometheus Configuration](#prometheus-configuration)
4. [Cost Metrics Collection](#cost-metrics-collection)
5. [Alert Configuration](#alert-configuration)
6. [CloudWatch Integration](#cloudwatch-integration)
7. [Automated Reporting](#automated-reporting)

---

## Monitoring Architecture

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Cost Monitoring Stack                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐     │
│  │   AWS Cost   │────│   AWS Cloud  │────│   AWS Billing│     │
│  │   Explorer   │    │    Watch     │    │   Metrics    │     │
│  └──────────────┘    └──────────────┘    └──────────────┘     │
│         │                   │                  │                  │
│         └───────────────────┴──────────────────┘               │
│                            │                                    │
│                     ┌──────▼──────┐                            │
│                     │   Cost      │                            │
│                     │   Exporter   │                            │
│                     └──────┬──────┘                            │
│                            │                                    │
│         ┌──────────────────┼──────────────────┐                │
│         │                  │                  │                │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐        │
│  │  Prometheus  │  │  CloudWatch │  │   Grafana   │        │
│  │   TSDB      │  │  Alarms     │  │  Dashboard  │        │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
│         │                  │                  │                │
│         └──────────────────┴──────────────────┘                │
│                            │                                    │
│                     ┌──────▼──────┐                            │
│                     │  Alert      │                            │
│                     │  Manager    │                            │
│                     └──────┬──────┘                            │
│                            │                                    │
│         ┌──────────────────┼──────────────────┐                │
│         │                  │                  │                │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐        │
│  │     SNS     │  │    Slack    │  │   PagerDuty │        │
│  │  Alerts     │  │  Webhooks   │  │  Integration│        │
│  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Purpose | Primary Metrics |
|-----------|---------|-----------------|
| AWS Cost Explorer | Historical cost analysis | Cost by service, tag, time |
| AWS CloudWatch | Real-time monitoring | CPU, memory, requests |
| AWS Billing Metrics | Granular cost data | Hourly/daily costs |
| Prometheus | Time-series storage | Custom cost metrics |
| Grafana | Visualization | Dashboards, alerts |
| Alert Manager | Alert routing | Notification delivery |

---

## Grafana Dashboard Setup

### Prerequisites

```bash
# Install dependencies
sudo apt-get update
sudo apt-get install -y docker docker-compose

# Clone the repository
git clone https://github.com/partsfinder/monitoring.git
cd monitoring
```

### Docker Compose Configuration

```yaml
# docker-compose.yml
version: '3.8'

services:
  prometheus:
    image: prom/prometheus:latest
    container_name: prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--storage.tsdb.retention.time=30d'
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
      - ./prometheus/rules:/etc/prometheus/rules
      - prometheus-data:/prometheus
    restart: unless-stopped

  grafana:
    image: grafana/grafana:latest
    container_name: grafana
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_USER=admin
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
      - GF_INSTALL_PLUGINS=grafana-piechart-panel
    volumes:
      - ./grafana/provisioning:/etc/grafana/provisioning
      - ./grafana/dashboards:/var/lib/grafana/dashboards
      - grafana-data:/var/lib/grafana
    restart: unless-stopped
    depends_on:
      - prometheus

  alertmanager:
    image: prom/alertmanager:latest
    container_name: alertmanager
    ports:
      - "9093:9093"
    volumes:
      - ./alertmanager/config.yml:/etc/alertmanager/config.yml
      - alertmanager-data:/alertmanager
    restart: unless-stopped

  cost-exporter:
    build: ./cost-exporter
    container_name: cost-exporter
    environment:
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
      - AWS_DEFAULT_REGION=${AWS_DEFAULT_REGION}
    volumes:
      - ./cost-exporter/config.yml:/app/config.yml
    restart: unless-stopped

volumes:
  prometheus-data:
  grafana-data:
  alertmanager-data:
```

### Import Cost Dashboard

```bash
# Import dashboard from monitoring/cost-dashboard.json
curl -X POST \
  http://localhost:3000/api/dashboards/db \
  -H "Content-Type: application/json" \
  -u admin:${GRAFANA_PASSWORD} \
  -d @monitoring/cost-dashboard.json
```

### Dashboard Panels

The cost dashboard includes the following panels:

| Panel ID | Name | Type | Metric |
|----------|------|------|--------|
| 1 | Total Monthly Cost | Stat | `aws_billing_total_cost` |
| 2 | Daily Cost Trend | Time Series | `increase(aws_billing_total_cost[1d])` |
| 3 | Cost by Service | Pie Chart | `sum by (service_name)` |
| 4 | Cost by Environment | Bar Gauge | `sum by (environment)` |
| 5 | Cost by Project | Bar Gauge | `sum by (project)` |
| 6 | Compute Costs | Time Series | `aws_billing_service_total_cost{service=~"EC2|Lambda|EKS"}` |
| 7 | Budget Utilization | Gauge | `(current_cost / budget_limit) * 100` |
| 8 | Storage Costs | Time Series | `aws_billing_service_total_cost{service=~"S3|EBS|EFS"}` |
| 9 | Reserved vs On-Demand | Time Series | Reserved vs OnDemand |
| 10 | Data Transfer Costs | Time Series | `aws_billing_total_cost{usage_type=~"DataTransfer.*"}` |
| 11-14 | KPIs | Stat | Cost per transaction, cost per user, etc. |
| 15 | Cost Anomalies | Table | `cost_anomalies` |

---

## Prometheus Configuration

### Prometheus Configuration File

```yaml
# prometheus/prometheus.yml
global:
  scrape_interval: 1m
  evaluation_interval: 1m
  external_labels:
    cluster: 'parts-finder'
    environment: 'production'

# Alertmanager configuration
alerting:
  alertmanagers:
    - static_configs:
        - targets:
            - alertmanager:9093

# Rule files
rule_files:
  - '/etc/prometheus/rules/*.yml'

# Scrape configurations
scrape_configs:
  # Cost exporter
  - job_name: 'cost-exporter'
    static_configs:
      - targets: ['cost-exporter:9103']
    scrape_interval: 5m
    metrics_path: '/metrics'

  # CloudWatch exporter (optional, for AWS metrics)
  - job_name: 'cloudwatch-exporter'
    static_configs:
      - targets: ['cloudwatch-exporter:9106']
    scrape_interval: 1m

  # AWS Billing metrics (via cost-exporter)
  - job_name: 'aws-billing'
    static_configs:
      - targets: ['cost-exporter:9103']
    scrape_interval: 1h
```

### Cost Exporter Configuration

```yaml
# cost-exporter/config.yml
exporter:
  port: 9103
  metrics_path: /metrics

aws:
  region: us-east-1
  billing:
    enabled: true
    metrics:
      - name: aws_billing_total_cost
        query: |
          SELECT BlendedCost
          FROM CostExplorer
          GROUP BY Time
          PERIOD 3600
        interval: 1h

      - name: aws_billing_service_total_cost
        query: |
          SELECT BlendedCost
          FROM CostExplorer
          GROUP BY Service
          PERIOD 3600
        interval: 1h

      - name: aws_billing_tagged_cost
        query: |
          SELECT BlendedCost
          FROM CostExplorer
          GROUP BY Environment, Project, CostCenter
          PERIOD 3600
        interval: 1h

  resource_tags:
    enabled: true
    services:
      - ec2
      - rds
      - s3
      - lambda
    tags:
      - Environment
      - Project
      - CostCenter
      - Owner
      - Application
```

### Cost Exporter Implementation

```python
#!/usr/bin/env python3
"""
AWS Cost Metrics Exporter for Prometheus
"""

from flask import Flask, Response
import boto3
from datetime import datetime, timedelta
import time

app = Flask(__name__)

ce = boto3.client('ce', region_name='us-east-1')

def get_cost_metrics():
    """Fetch cost metrics from AWS Cost Explorer"""
    end_date = datetime.now()
    start_date = end_date - timedelta(days=1)

    # Total cost
    response = ce.get_cost_and_usage(
        TimePeriod={'Start': start_date.strftime('%Y-%m-%d'), 'End': end_date.strftime('%Y-%m-%d')},
        Granularity='HOURLY',
        Metrics=['UnblendedCost']
    )

    total_cost = 0
    for result in response['ResultsByTime']:
        total_cost += float(result['Total']['UnblendedCost']['Amount'])

    metrics = f"""# HELP aws_billing_total_cost_hourly Total AWS cost per hour
# TYPE aws_billing_total_cost_hourly gauge
aws_billing_total_cost_hourly {total_cost}
"""

    # Cost by service
    service_response = ce.get_cost_and_usage(
        TimePeriod={'Start': start_date.strftime('%Y-%m-%d'), 'End': end_date.strftime('%Y-%m-%d')},
        Granularity='HOURLY',
        Metrics=['UnblendedCost'],
        GroupBy=[{'Type': 'DIMENSION', 'Key': 'SERVICE'}]
    )

    service_metrics = """# HELP aws_billing_service_cost_hourly Cost by service
# TYPE aws_billing_service_cost_hourly gauge
"""

    for result in service_response['ResultsByTime']:
        for group in result['Groups']:
            service = group['Keys'][0]
            cost = float(group['Metrics']['UnblendedCost']['Amount'])
            service_metrics += f'aws_billing_service_cost_hourly{{service="{service}"}} {cost}\n'

    return metrics + service_metrics

@app.route('/metrics')
def metrics():
    """Prometheus metrics endpoint"""
    return Response(get_cost_metrics(), mimetype='text/plain')

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=9103)
```

---

## Cost Metrics Collection

### AWS Cost Explorer API

Enable Cost and Usage Reports (CUR):

```bash
# Enable Cost and Usage Report
aws cur put-report-definition \
  --report-definition file://report-definition.json
```

```json
// report-definition.json
{
  "ReportName": "parts-finder-cost-report",
  "TimeUnit": "HOURLY",
  "Format": "PARQUET",
  "Compression": "GZIP",
  "AdditionalSchemaElements": ["RESOURCES"],
  "S3Bucket": "parts-finder-cost-reports",
  "S3Prefix": "cost-reports/",
  "S3Region": "us-east-1",
  "AdditionalArtifacts": ["REDSHIFT"],
  "RefreshClosedReports": true,
  "ReportVersioning": "CREATE_NEW_REPORT"
}
```

### CloudWatch Metrics

Custom metrics for cost monitoring:

```python
import boto3

cloudwatch = boto3.client('cloudwatch')

def put_cost_metric(metric_name, value, dimensions):
    """Publish custom cost metric to CloudWatch"""
    cloudwatch.put_metric_data(
        Namespace='PartsFinder/Cost',
        MetricData=[{
            'MetricName': metric_name,
            'Value': value,
            'Unit': 'None',
            'Dimensions': dimensions,
            'Timestamp': datetime.now()
        }]
    )

# Example: Publish estimated daily cost
put_cost_metric(
    'EstimatedDailyCost',
    500.00,
    [{'Name': 'Environment', 'Value': 'production'}]
)
```

### Lambda Metrics Collector

Create Lambda function to collect and publish cost metrics:

```python
# lambda_function.py
import boto3
import os
from datetime import datetime, timedelta

ce = boto3.client('ce')
cw = boto3.client('cloudwatch')

def lambda_handler(event, context):
    """Lambda handler to collect cost metrics"""

    # Get cost for last 24 hours
    end_date = datetime.now()
    start_date = end_date - timedelta(hours=24)

    # Total cost
    response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': start_date.strftime('%Y-%m-%d'),
            'End': end_date.strftime('%Y-%m-%d')
        },
        Granularity='DAILY',
        Metrics=['UnblendedCost']
    )

    total_cost = float(response['ResultsByTime'][0]['Total']['UnblendedCost']['Amount'])

    # Publish to CloudWatch
    cw.put_metric_data(
        Namespace='PartsFinder/Cost',
        MetricData=[{
            'MetricName': 'DailyCost',
            'Value': total_cost,
            'Unit': 'None',
            'Timestamp': datetime.now()
        }]
    )

    return {
        'statusCode': 200,
        'body': f'Published daily cost: ${total_cost:.2f}'
    }
```

Deploy Lambda:

```bash
aws lambda create-function \
  --function-name cost-metrics-collector \
  --runtime python3.9 \
  --handler lambda_function.lambda_handler \
  --role arn:aws:iam::123456789012:role/cost-collector-role \
  --zip-file fileb://cost-collector.zip

# Schedule to run every hour
aws events put-rule \
  --name cost-metrics-hourly \
  --schedule-expression 'rate(1 hour)'

aws lambda add-permission \
  --function-name cost-metrics-collector \
  --statement-id cost-metrics-hourly \
  --action lambda:InvokeFunction \
  --principal events.amazonaws.com \
  --source-arn arn:aws:events:us-east-1:123456789012:rule/cost-metrics-hourly

aws events put-targets \
  --rule cost-metrics-hourly \
  --targets Id=1,Arn=arn:aws:lambda:us-east-1:123456789012:function:cost-metrics-collector
```

---

## Alert Configuration

### Alert Manager Configuration

```yaml
# alertmanager/config.yml
global:
  resolve_timeout: 5m

route:
  group_by: ['alertname', 'severity']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 12h
  receiver: 'default'
  routes:
    - match:
        severity: critical
      receiver: 'pagerduty'
    - match:
        severity: warning
      receiver: 'slack'
    - match:
        severity: info
      receiver: 'email'

receivers:
  - name: 'default'
    slack_configs:
      - api_url: ${SLACK_WEBHOOK_URL}
        channel: '#platform-alerts'

  - name: 'pagerduty'
    pagerduty_configs:
      - service_key: ${PAGERDUTY_SERVICE_KEY}
        description: '{{ .GroupLabels.alertname }}'

  - name: 'slack'
    slack_configs:
      - api_url: ${SLACK_WEBHOOK_URL}
        channel: '#platform-alerts'
        title: '{{ .GroupLabels.alertname }}'
        text: '{{ range .Alerts }}{{ .Annotations.description }}{{ end }}'

  - name: 'email'
    email_configs:
      - to: 'finops@partsfinder.com'
        from: 'alerts@partsfinder.com'
```

### Prometheus Alert Rules

```yaml
# prometheus/rules/cost-alerts.yml
groups:
  - name: budget_alerts
    interval: 1h
    rules:
      - alert: HighBudgetUtilization
        expr: (aws_billing_total_cost / 15000) * 100 > 80
        for: 5m
        labels:
          severity: warning
          category: budget
        annotations:
          summary: "Budget at {{ $value }}% utilization"
          description: "Total monthly budget is at {{ $value }}% of $15,000"

      - alert: CriticalBudgetUtilization
        expr: (aws_billing_total_cost / 15000) * 100 > 95
        for: 5m
        labels:
          severity: critical
          category: budget
        annotations:
          summary: "CRITICAL: Budget at {{ $value }}% utilization"
          description: "Total monthly budget is at {{ $value }}% of $15,000"

  - name: cost_anomaly_alerts
    interval: 30m
    rules:
      - alert: DailyCostSpike
        expr: increase(aws_billing_total_cost[1d]) > 500
        for: 1h
        labels:
          severity: warning
          category: anomaly
        annotations:
          summary: "Daily cost spike: ${{ $value }}"
          description: "Today's cost is ${{ $value }} which exceeds normal threshold"

      - alert: CostSpikeWeekOverWeek
        expr: increase(aws_billing_total_cost[7d]) / increase(aws_billing_total_cost[7d] offset 7d) > 1.2
        for: 1h
        labels:
          severity: warning
          category: anomaly
        annotations:
          summary: "Cost increased {{ $value | humanizePercentage }} week-over-week"

  - name: resource_alerts
    interval: 1h
    rules:
      - alert: LowEC2Utilization
        expr: avg(aws_ec2_cpuutilization{environment="development"}) < 5
        for: 24h
        labels:
          severity: info
          category: utilization
        annotations:
          summary: "Low EC2 utilization in development"
          description: "Development instances have averaged {{ $value }}% CPU over 24 hours"

      - alert: UnusedResourcesDetected
        expr: unused_resources > 0
        for: 5m
        labels:
          severity: info
          category: cleanup
        annotations:
          summary: "{{ $value }} unused resources detected"
          description: "Consider reviewing and cleaning up unused resources"
```

---

## CloudWatch Integration

### CloudWatch Alarms

Create CloudWatch alarms for budget thresholds:

```bash
# AWS Budget alarm
aws cloudwatch put-metric-alarm \
  --alarm-name MonthlyBudgetAlarm \
  --alarm-description "Alert when monthly budget exceeds threshold" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 21600 \
  --evaluation-periods 1 \
  --threshold 12000 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=Currency,Value=USD

# Cost anomaly detection alarm
aws cloudwatch put-metric-alarm \
  --alarm-name CostAnomalyAlarm \
  --alarm-description "Alert on cost anomaly" \
  --metric-name AnomalyDetectionBandwidth \
  --namespace AWS/Billing \
  --statistic Bandwidth \
  --period 86400 \
  --evaluation-periods 1 \
  --threshold 3 \
  --comparison-operator GreaterThanThreshold
```

### CloudWatch Dashboard

Create CloudWatch dashboard:

```bash
aws cloudwatch put-dashboard \
  --dashboard-name PartsFinderCost \
  --dashboard-body file://cloudwatch-dashboard.json
```

```json
// cloudwatch-dashboard.json
{
  "widgets": [
    {
      "type": "metric",
      "x": 0,
      "y": 0,
      "width": 6,
      "height": 6,
      "properties": {
        "metrics": [
          ["AWS/Billing", "EstimatedCharges", "Currency", {"stat": "Maximum"}]
        ],
        "period": 21600,
        "stat": "Maximum",
        "region": "us-east-1",
        "title": "Estimated Monthly Charges"
      }
    },
    {
      "type": "log",
      "x": 6,
      "y": 0,
      "width": 12,
      "height": 6,
      "properties": {
        "logs": [
          {
            "logGroup": "/aws/lambda/cost-metrics-collector",
            "region": "us-east-1",
            "title": "Cost Metrics Logs"
          }
        ]
      }
    }
  ]
}
```

---

## Automated Reporting

### Daily Cost Summary Email

```python
#!/usr/bin/env python3
"""
Generate and email daily cost summary
"""

import boto3
import smtplib
from email.mime.text import MIMEText
from datetime import datetime, timedelta

ce = boto3.client('ce')
ses = boto3.client('ses')

def generate_daily_report():
    """Generate daily cost report"""
    end_date = datetime.now()
    start_date = end_date - timedelta(days=1)

    # Get yesterday's cost
    response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': start_date.strftime('%Y-%m-%d'),
            'End': end_date.strftime('%Y-%m-%d')
        },
        Granularity='DAILY',
        Metrics=['UnblendedCost'],
        GroupBy=[{'Type': 'DIMENSION', 'Key': 'SERVICE'}]
    )

    # Build report
    report = f"Daily Cost Summary - {start_date.strftime('%Y-%m-%d')}\n"
    report += "=" * 50 + "\n\n"

    total_cost = 0
    for result in response['ResultsByTime']:
        for group in result['Groups']:
            service = group['Keys'][0]
            cost = float(group['Metrics']['UnblendedCost']['Amount'])
            total_cost += cost
            report += f"{service}: ${cost:.2f}\n"

    report += f"\nTotal: ${total_cost:.2f}\n"

    return report

def send_email(subject, body):
    """Send email via SES"""
    msg = MIMEText(body)
    msg['Subject'] = subject
    msg['From'] = 'reports@partsfinder.com'
    msg['To'] = 'finops@partsfinder.com'

    ses.send_raw_email(RawMessage={'Data': msg.as_string()})

if __name__ == '__main__':
    report = generate_daily_report()
    send_email('Daily Cost Summary', report)
```

### Weekly Cost Report

```python
#!/usr/bin/env python3
"""
Generate weekly cost report with trends
"""

import boto3
from datetime import datetime, timedelta
import pandas as pd

ce = boto3.client('ce')

def generate_weekly_report():
    """Generate weekly cost report"""
    end_date = datetime.now()
    start_date = end_date - timedelta(days=7)

    # Get daily costs
    response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': start_date.strftime('%Y-%m-%d'),
            'End': end_date.strftime('%Y-%m-%d')
        },
        Granularity='DAILY',
        Metrics=['UnblendedCost']
    )

    daily_costs = []
    for result in response['ResultsByTime']:
        date = result['TimePeriod']['Start']
        cost = float(result['Total']['UnblendedCost']['Amount'])
        daily_costs.append({'date': date, 'cost': cost})

    df = pd.DataFrame(daily_costs)

    report = f"Weekly Cost Report\n"
    report += f"Period: {start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}\n"
    report += "=" * 50 + "\n\n"

    report += f"Total Weekly Cost: ${df['cost'].sum():.2f}\n"
    report += f"Average Daily Cost: ${df['cost'].mean():.2f}\n"
    report += f"Max Daily Cost: ${df['cost'].max():.2f}\n"
    report += f"Min Daily Cost: ${df['cost'].min():.2f}\n"

    # Calculate week-over-week change
    prev_week_start = start_date - timedelta(days=7)
    prev_week_end = start_date

    prev_response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': prev_week_start.strftime('%Y-%m-%d'),
            'End': prev_week_end.strftime('%Y-%m-%d')
        },
        Granularity='DAILY',
        Metrics=['UnblendedCost']
    )

    prev_total = sum(
        float(r['Total']['UnblendedCost']['Amount'])
        for r in prev_response['ResultsByTime']
    )

    current_total = df['cost'].sum()
    change = ((current_total - prev_total) / prev_total) * 100

    report += f"\nWeek-over-Week Change: {change:+.1f}%\n"

    return report
```

### Monthly Cost Report

```python
#!/usr/bin/env python3
"""
Generate comprehensive monthly cost report
"""

import boto3
from datetime import datetime, timedelta
import json

ce = boto3.client('ce')

def generate_monthly_report():
    """Generate monthly cost report"""
    end_date = datetime.now().replace(day=1)
    start_date = (end_date - timedelta(days=1)).replace(day=1)

    # Get costs by service
    service_response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': start_date.strftime('%Y-%m-%d'),
            'End': end_date.strftime('%Y-%m-%d')
        },
        Granularity='MONTHLY',
        Metrics=['UnblendedCost'],
        GroupBy=[{'Type': 'DIMENSION', 'Key': 'SERVICE'}]
    )

    # Get costs by environment
    tag_response = ce.get_cost_and_usage(
        TimePeriod={
            'Start': start_date.strftime('%Y-%m-%d'),
            'End': end_date.strftime('%Y-%m-%d')
        },
        Granularity='MONTHLY',
        Metrics=['UnblendedCost'],
        GroupBy=[{'Type': 'TAG', 'Key': 'Environment'}]
    )

    report = {
        'period': {
            'start': start_date.strftime('%Y-%m-%d'),
            'end': end_date.strftime('%Y-%m-%d')
        },
        'by_service': [],
        'by_environment': [],
        'total': 0
    }

    # Process service costs
    for result in service_response['ResultsByTime']:
        for group in result['Groups']:
            service = group['Keys'][0]
            cost = float(group['Metrics']['UnblendedCost']['Amount'])
            report['by_service'].append({
                'service': service,
                'cost': round(cost, 2)
            })
            report['total'] += cost

    # Process environment costs
    for result in tag_response['ResultsByTime']:
        for group in result['Groups']:
            env = group['Keys'][0]
            cost = float(group['Metrics']['UnblendedCost']['Amount'])
            report['by_environment'].append({
                'environment': env,
                'cost': round(cost, 2)
            })

    report['total'] = round(report['total'], 2)

    return report

if __name__ == '__main__':
    report = generate_monthly_report()
    print(json.dumps(report, indent=2))
```

---

## Summary and Checklist

### Setup Checklist

**Infrastructure:**
- [ ] Deploy Prometheus, Grafana, Alert Manager
- [ ] Deploy cost exporter
- [ ] Configure Prometheus scrape targets
- [ ] Configure Alert Manager routing

**Data Collection:**
- [ ] Enable Cost and Usage Reports (CUR)
- [ ] Deploy Lambda cost metrics collector
- [ ] Schedule hourly metrics collection
- [ ] Configure CloudWatch alarms

**Dashboards:**
- [ ] Import Grafana cost dashboard
- [ ] Create CloudWatch dashboard
- [ ] Verify metric visibility
- [ ] Set up data source connections

**Alerting:**
- [ ] Configure alert rules
- [ ] Set up notification channels (Slack, email, PagerDuty)
- [ ] Test alert delivery
- [ ] Configure alert escalation

**Reporting:**
- [ ] Set up daily cost summary email
- [ ] Set up weekly cost report
- [ ] Set up monthly cost report
- [ ] Automate report delivery

**Documentation:**
- [ ] Document dashboard access
- [ ] Document alert runbooks
- [ ] Document escalation procedures
- [ ] Train team on dashboard usage

### Monitoring Best Practices

1. **Monitor the Right Metrics**
   - Focus on actionable metrics
   - Monitor both costs and utilization
   - Track efficiency metrics (cost per transaction, cost per user)

2. **Set Appropriate Thresholds**
   - Base thresholds on historical data
   - Avoid alert fatigue
   - Use severity levels appropriately

3. **Review Regularly**
   - Review dashboards weekly
   - Update alert rules quarterly
   - Refine thresholds based on feedback

4. **Automate Reporting**
   - Automate daily, weekly, monthly reports
   - Distribute to relevant stakeholders
   - Track progress on optimization goals

**Document Version**: 1.0
**Last Updated**: 2026-01-22
**Maintained By**: FinOps Team
