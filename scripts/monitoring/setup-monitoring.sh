#!/bin/bash
# BC/DR Monitoring and Alerting System Setup
# This script sets up comprehensive monitoring for BC/DR operations

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../config/monitoring/monitoring-config.yaml"
LOG_FILE="/var/log/bcdr-monitoring-setup.log"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Logging function
log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${BLUE}[$timestamp] [$level] $message${NC}"
}

log_info() { log "INFO" "$@"; }
log_success() { echo -e "${GREEN}[SUCCESS] $*${NC}"; }
log_warn() { echo -e "${YELLOW}[WARN] $*${NC}"; }

# Load configuration
load_config() {
    if [[ ! -f "$CONFIG_FILE" ]]; then
        log_error "Configuration file not found: $CONFIG_FILE"
        exit 1
    fi
    
    # Parse YAML config
    export $(python3 -c "
import yaml
import os

with open('$CONFIG_FILE', 'r') as f:
    config = yaml.safe_load(f)

# Export monitoring configuration variables
if 'monitoring' in config:
    for key, value in config['monitoring'].items():
        print(f'MONITORING_{key.upper()}={value}')
")
}

# Setup CloudWatch monitoring
setup_cloudwatch_monitoring() {
    log_info "Setting up CloudWatch monitoring for BC/DR..."
    
    # Create CloudWatch dashboard
    local dashboard_name="BC/DR-Operations-Dashboard"
    
    cat > "/tmp/cloudwatch-dashboard.json" << 'EOF'
{
    "widgets": [
        {
            "type": "metric",
            "x": 0,
            "y": 0,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "BC/DR/Backup", "BackupSuccessCount", "ServiceName", "Database" ],
                    [ "BC/DR/Backup", "BackupFailureCount", "ServiceName", "Database" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "Database Backup Status",
                "period": 300,
                "stat": "Sum"
            }
        },
        {
            "type": "metric",
            "x": 12,
            "y": 0,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "AWS/RDS", "ReplicaLag", "DBInstanceIdentifier", "*-db-standby" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "Database Replication Lag",
                "period": 60,
                "stat": "Average",
                "yAxis": {
                    "left": {
                        "min": 0,
                        "max": 10
                    }
                }
            }
        },
        {
            "type": "metric",
            "x": 0,
            "y": 6,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "BC/DR/Recovery", "RecoveryTime", "RecoveryType", "Failover" ],
                    [ ".", "RecoveryTime", ".", "Rollback" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "Recovery Operations Performance",
                "period": 300,
                "stat": "Average"
            }
        },
        {
            "type": "metric",
            "x": 12,
            "y": 6,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "AWS/ElastiCache", "CPUUtilization", "ReplicationGroupId", "*redis*" ],
                    [ ".", "CurrConnections", ".", ".", ".", "." ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "Redis Cluster Health",
                "period": 300,
                "stat": "Average"
            }
        },
        {
            "type": "metric",
            "x": 0,
            "y": 12,
            "width": 24,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "BC/DR/Testing", "TestSuccessRate", "TestType", "BackupRestore" ],
                    [ ".", "TestSuccessRate", ".", "Failover" ],
                    [ ".", "TestSuccessRate", ".", "DRDrill" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "BC/DR Testing Success Rates",
                "period": 3600,
                "stat": "Average"
            }
        }
    ]
}
EOF
    
    # Create CloudWatch dashboard
    aws cloudwatch put-dashboard \
        --dashboard-name "$dashboard_name" \
        --dashboard-body file:///tmp/cloudwatch-dashboard.json \
        || log_warn "Failed to create CloudWatch dashboard"
    
    # Setup custom metrics
    setup_custom_metrics
    
    log_success "CloudWatch monitoring setup completed"
}

# Setup custom metrics
setup_custom_metrics() {
    log_info "Setting up custom BC/DR metrics..."
    
    # Create metric filters for log groups
    local log_groups=(
        "/aws/backup/operations"
        "/aws/dr/recovery-operations"
        "/aws/dr/failover-operations"
        "/aws/compliance/audit"
        "/aws/replication/monitoring"
    )
    
    for log_group in "${log_groups[@]}"; do
        # Backup operations metrics
        create_metric_filter "$log_group" "backup_success" "Backup Success Count" "Count"
        create_metric_filter "$log_group" "backup_failure" "Backup Failure Count" "Count"
        create_metric_filter "$log_group" "backup_duration" "Backup Duration" "Seconds"
        
        # Recovery operations metrics
        create_metric_filter "$log_group" "recovery_time" "Recovery Time" "Seconds"
        create_metric_filter "$log_group" "recovery_success" "Recovery Success Count" "Count"
        create_metric_filter "$log_group" "recovery_failure" "Recovery Failure Count" "Count"
        
        # Failover operations metrics
        create_metric_filter "$log_group" "failover_time" "Failover Time" "Seconds"
        create_metric_filter "$log_group" "failover_success" "Failover Success Count" "Count"
        
        # Testing metrics
        create_metric_filter "$log_group" "test_success_rate" "Test Success Rate" "Percent"
        create_metric_filter "$log_group" "test_duration" "Test Duration" "Seconds"
    done
    
    log_success "Custom metrics setup completed"
}

# Create metric filter
create_metric_filter() {
    local log_group="$1"
    local filter_pattern="$2"
    local filter_name="$3"
    local metric_name="$4"
    local metric_value="$5"
    
    # Create metric filter
    aws logs put-metric-filter \
        --log-group-name "$log_group" \
        --filter-name "${filter_name}-${filter_pattern}" \
        --filter-pattern "$filter_pattern" \
        --metric-transformations \
            metricNamespace=BC/DR \
            metricName="${filter_pattern^^}" \
            metricValue="$metric_value" \
        || log_warn "Failed to create metric filter: $filter_name"
}

# Setup Grafana dashboard (if available)
setup_grafana_dashboard() {
    log_info "Setting up Grafana dashboard..."
    
    # Create Grafana dashboard JSON
    local dashboard_json='{
        "dashboard": {
            "id": null,
            "title": "BC/DR Operations Dashboard",
            "tags": ["bcdr", "monitoring"],
            "timezone": "browser",
            "panels": [
                {
                    "id": 1,
                    "title": "Backup Operations",
                    "type": "stat",
                    "targets": [
                        {
                            "expr": "sum(increase(bcdr_backup_success_total[1h]))",
                            "legendFormat": "Successful Backups"
                        },
                        {
                            "expr": "sum(increase(bcdr_backup_failure_total[1h]))",
                            "legendFormat": "Failed Backups"
                        }
                    ],
                    "gridPos": {"h": 8, "w": 12, "x": 0, "y": 0}
                },
                {
                    "id": 2,
                    "title": "Recovery Performance",
                    "type": "graph",
                    "targets": [
                        {
                            "expr": "histogram_quantile(0.95, rate(bcdr_recovery_duration_seconds_bucket[1h]))",
                            "legendFormat": "95th Percentile"
                        },
                        {
                            "expr": "histogram_quantile(0.50, rate(bcdr_recovery_duration_seconds_bucket[1h]))",
                            "legendFormat": "50th Percentile"
                        }
                    ],
                    "gridPos": {"h": 8, "w": 12, "x": 12, "y": 0}
                },
                {
                    "id": 3,
                    "title": "RTO/RPO Compliance",
                    "type": "stat",
                    "targets": [
                        {
                            "expr": "100 * avg(bcdr_rto_achieved) / avg(bcdr_rto_target)",
                            "legendFormat": "RTO Achievement %"
                        },
                        {
                            "expr": "100 * avg(bcdr_rpo_achieved) / avg(bcdr_rto_target)",
                            "legendFormat": "RPO Achievement %"
                        }
                    ],
                    "gridPos": {"h": 8, "w": 24, "x": 0, "y": 8}
                }
            ],
            "time": {"from": "now-1h", "to": "now"},
            "refresh": "30s"
        }
    }'
    
    # Save dashboard configuration
    echo "$dashboard_json" > "/tmp/grafana-bcdr-dashboard.json"
    
    log_success "Grafana dashboard configuration created"
}

# Setup Prometheus monitoring
setup_prometheus_monitoring() {
    log_info "Setting up Prometheus monitoring..."
    
    # Create Prometheus configuration
    cat > "/tmp/prometheus.yml" << 'EOF'
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "bcdr_alerts.yml"

scrape_configs:
  - job_name: 'bcdr-metrics'
    static_configs:
      - targets: ['localhost:9090']
    scrape_interval: 30s
    metrics_path: /metrics
    
alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093
EOF
    
    # Create alert rules
    cat > "/tmp/bcdr_alerts.yml" << 'EOF'
groups:
- name: bcdr_alerts
  rules:
  - alert: BackupFailure
    expr: increase(bcdr_backup_failure_total[1h]) > 0
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "BC/DR Backup failure detected"
      description: "Backup operations have failed {{ $value }} times in the last hour"

  - alert: ReplicationLagHigh
    expr: bcdr_replication_lag_seconds > 1
    for: 2m
    labels:
      severity: warning
    annotations:
      summary: "Database replication lag is too high"
      description: "Replication lag is {{ $value }} seconds"

  - alert: RTOTargetExceeded
    expr: bcdr_recovery_time_seconds > bcdr_rto_target_seconds
    for: 0m
    labels:
      severity: critical
    annotations:
      summary: "RTO target exceeded"
      description: "Recovery time {{ $value }} exceeded RTO target {{ $labels.target }} seconds"

  - alert: TestFailure
    expr: increase(bcdr_test_failure_total[1h]) > 0
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "BC/DR test failures detected"
      description: "Test operations have failed {{ $value }} times in the last hour"
EOF
    
    log_success "Prometheus monitoring configuration created"
}

# Setup alerting rules
setup_alerting_rules() {
    log_info "Setting up comprehensive alerting rules..."
    
    # SNS topic for BC/DR alerts
    local alert_topics=(
        "BC/DR-Backup-Alerts"
        "BC/DR-Recovery-Alerts"
        "BC/DR-Compliance-Alerts"
        "BC/DR-Critical-Alerts"
    )
    
    for topic in "${alert_topics[@]}"; do
        # Create SNS topic
        aws sns create-topic --name "$topic" \
            || log_warn "Failed to create SNS topic: $topic"
        
        # Create email subscription
        # Note: Email addresses would be configured based on environment
        log_info "Topic created: $topic"
    done
    
    # Setup CloudWatch alarm actions
    setup_cloudwatch_alarms
    
    log_success "Alerting rules setup completed"
}

# Setup CloudWatch alarms
setup_cloudwatch_alarms() {
    log_info "Setting up CloudWatch alarms..."
    
    # Backup-related alarms
    aws cloudwatch put-metric-alarm \
        --alarm-name "BC-DR-Backup-Failure" \
        --alarm-description "Alert when backup operations fail" \
        --metric-name "BackupFailureCount" \
        --namespace "BC/DR/Backup" \
        --statistic "Sum" \
        --period 300 \
        --threshold 1 \
        --comparison-operator "GreaterThanThreshold" \
        --evaluation-periods 1 \
        --alarm-actions "arn:aws:sns:us-east-1:123456789012:BC/DR-Backup-Alerts" \
        || log_warn "Failed to create backup failure alarm"
    
    # Replication lag alarm
    aws cloudwatch put-metric-alarm \
        --alarm-name "BC-DR-Replication-Lag" \
        --alarm-description "Alert when replication lag is too high" \
        --metric-name "ReplicaLag" \
        --namespace "AWS/RDS" \
        --statistic "Average" \
        --period 60 \
        --threshold 1 \
        --comparison-operator "GreaterThanThreshold" \
        --evaluation-periods 2 \
        --alarm-actions "arn:aws:sns:us-east-1:123456789012:BC/DR-Critical-Alerts" \
        || log_warn "Failed to create replication lag alarm"
    
    # RTO compliance alarm
    aws cloudwatch put-metric-alarm \
        --alarm-name "BC-DR-RTO-Compliance" \
        --alarm-description "Alert when RTO target is exceeded" \
        --metric-name "RecoveryTime" \
        --namespace "BC/DR/Recovery" \
        --statistic "Maximum" \
        --period 300 \
        --threshold 1800 \
        --comparison-operator "GreaterThanThreshold" \
        --evaluation-periods 1 \
        --alarm-actions "arn:aws:sns:us-east-1:123456789012:BC/DR-Critical-Alerts" \
        || log_warn "Failed to create RTO compliance alarm"
    
    log_success "CloudWatch alarms setup completed"
}

# Setup log aggregation
setup_log_aggregation() {
    log_info "Setting up log aggregation for BC/DR..."
    
    # Create log groups
    local log_groups=(
        "/aws/bcdr/backup-operations"
        "/aws/bcdr/recovery-operations"
        "/aws/bcdr/failover-operations"
        "/aws/bcdr/testing-operations"
        "/aws/bcdr/compliance-audit"
    )
    
    for log_group in "${log_groups[@]}"; do
        aws logs create-log-group \
            --log-group-name "$log_group" \
            || log_warn "Failed to create log group: $log_group"
        
        # Set retention policy (90 days for operational logs, 7 years for compliance)
        local retention_days=90
        if [[ "$log_group" == *"compliance"* ]]; then
            retention_days=2555  # 7 years
        fi
        
        aws logs put-retention-policy \
            --log-group-name "$log_group" \
            --retention-in-days "$retention_days" \
            || log_warn "Failed to set retention policy for: $log_group"
    done
    
    # Setup log subscriptions for real-time processing
    for log_group in "${log_groups[@]}"; do
        # This would typically involve Lambda functions or Kinesis
        log_info "Log group configured: $log_group"
    done
    
    log_success "Log aggregation setup completed"
}

# Setup compliance monitoring
setup_compliance_monitoring() {
    log_info "Setting up compliance monitoring..."
    
    # Create compliance dashboard
    cat > "/tmp/compliance-dashboard.json" << 'EOF'
{
    "widgets": [
        {
            "type": "metric",
            "x": 0,
            "y": 0,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "BC/DR/Compliance", "RTOCompliance", "System", "*" ],
                    [ "BC/DR/Compliance", "RPOCompliance", "System", "*" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "RTO/RPO Compliance Status",
                "period": 3600,
                "stat": "Average"
            }
        },
        {
            "type": "metric",
            "x": 12,
            "y": 0,
            "width": 12,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "BC/DR/Compliance", "BackupRetentionCompliance" ],
                    [ "BC/DR/Compliance", "AuditLogRetentionCompliance" ]
                ],
                "view": "pie",
                "region": "us-east-1",
                "title": "Retention Policy Compliance",
                "period": 86400
            }
        },
        {
            "type": "metric",
            "x": 0,
            "y": 6,
            "width": 24,
            "height": 6,
            "properties": {
                "metrics": [
                    [ "BC/DR/Compliance", "DRTestFrequency", "TestType", "*" ],
                    [ "BC/DR/Compliance", "RecoveryTestSuccessRate", "TestType", "*" ]
                ],
                "view": "timeSeries",
                "stacked": false,
                "region": "us-east-1",
                "title": "DR Testing Compliance",
                "period": 86400,
                "stat": "Average"
            }
        }
    ]
}
EOF
    
    # Setup compliance reporting
    aws cloudwatch put-dashboard \
        --dashboard-name "BC-DR-Compliance-Dashboard" \
        --dashboard-body file:///tmp/compliance-dashboard.json \
        || log_warn "Failed to create compliance dashboard"
    
    log_success "Compliance monitoring setup completed"
}

# Main function
main() {
    log_info "Starting BC/DR Monitoring and Alerting System Setup"
    
    # Load configuration
    load_config
    
    # Setup monitoring components
    setup_cloudwatch_monitoring
    setup_custom_metrics
    setup_grafana_dashboard
    setup_prometheus_monitoring
    setup_alerting_rules
    setup_log_aggregation
    setup_compliance_monitoring
    
    log_success "BC/DR Monitoring and Alerting System Setup completed successfully"
    
    # Cleanup temporary files
    rm -f /tmp/cloudwatch-dashboard.json /tmp/grafana-bcdr-dashboard.json
    rm -f /tmp/prometheus.yml /tmp/bcdr_alerts.yml /tmp/compliance-dashboard.json
}

# Create log directory
mkdir -p "$(dirname "$LOG_FILE")"

# Run main function
main "$@"