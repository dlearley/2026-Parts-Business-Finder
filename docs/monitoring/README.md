# Monitoring & Alerting Guide

## Overview

This document describes the monitoring infrastructure, dashboards, alerting rules, and log aggregation for the Parts Business Finder platform.

## Monitoring Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Monitoring Stack                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│  │ Application │  │ Kubernetes  │  │  Database   │  │   Redis     │   │
│  │   Metrics   │  │   Metrics   │  │   Metrics   │  │   Metrics   │   │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘   │
│         │                │                │                │          │
│         └────────────────┼────────────────┼────────────────┘          │
│                          ▼                ▼                           │
│                   ┌────────────────────────────┐                      │
│                   │        Prometheus          │                      │
│                   │    (Metrics Collection)    │                      │
│                   └─────────────┬──────────────┘                      │
│                                 │                                      │
│         ┌───────────────────────┼───────────────────────┐             │
│         ▼                       ▼                       ▼             │
│  ┌─────────────┐        ┌─────────────┐        ┌─────────────┐       │
│  │   Grafana   │        │ AlertManager│        │   Loki      │       │
│  │ (Dashboards)│        │  (Alerting) │        │   (Logs)    │       │
│  └─────────────┘        └──────┬──────┘        └─────────────┘       │
│                                │                                      │
│                         ┌──────▼──────┐                              │
│                         │   PagerDuty │                              │
│                         │    Slack    │                              │
│                         │    Email    │                              │
│                         └─────────────┘                              │
│                                                                       │
└───────────────────────────────────────────────────────────────────────┘
```

## Metrics Categories

### Application Metrics

| Metric | Description | Target |
|--------|-------------|--------|
| `http_request_duration_seconds` | Request latency histogram | P95 < 500ms |
| `http_requests_total` | Total request count | - |
| `http_request_errors_total` | Error count | Rate < 0.1% |
| `parts_search_duration_seconds` | Parts search latency | P95 < 300ms |
| `active_users` | Concurrent users gauge | - |
| `parts_database_size` | Total parts in catalog | - |

### Infrastructure Metrics

| Metric | Description | Warning | Critical |
|--------|-------------|---------|----------|
| `cpu_usage_percent` | CPU utilization | > 70% | > 85% |
| `memory_usage_percent` | Memory utilization | > 75% | > 90% |
| `disk_usage_percent` | Disk utilization | > 80% | > 90% |
| `network_bytes_total` | Network throughput | - | - |

### Database Metrics

| Metric | Description | Warning | Critical |
|--------|-------------|---------|----------|
| `pg_connections_active` | Active connections | > 60% pool | > 80% pool |
| `pg_replication_lag_seconds` | Replication lag | > 5s | > 30s |
| `pg_query_duration_seconds` | Query latency | P95 > 100ms | P95 > 500ms |
| `pg_deadlocks_total` | Deadlock count | > 0 | > 5/hour |

### Cache Metrics

| Metric | Description | Target |
|--------|-------------|--------|
| `redis_hit_rate` | Cache hit ratio | > 95% |
| `redis_memory_used_bytes` | Memory usage | < 80% |
| `redis_connected_clients` | Client connections | < max_clients |
| `redis_replication_lag` | Replication lag | < 1s |

### Business Metrics

| Metric | Description | Baseline |
|--------|-------------|----------|
| `parts_searches_per_minute` | Search volume | TBD |
| `successful_checkouts` | Completed orders | TBD |
| `user_registrations` | New signups | TBD |
| `conversion_rate` | Search to checkout | TBD |

## Dashboards

### Main Dashboard: System Overview
- Service health status (all services)
- Request rate and latency (P50, P95, P99)
- Error rate
- Active users
- Infrastructure utilization summary

### Dashboard: API Performance
- Request latency by endpoint
- Request volume by endpoint
- Error rate by endpoint
- Slow requests (> 1s)
- Top 10 slowest endpoints

### Dashboard: Database Performance
- Query latency distribution
- Active connections
- Connection pool utilization
- Replication lag
- Slow queries log
- Index usage statistics

### Dashboard: Parts Search
- Search volume
- Search latency
- Popular search terms
- Filter usage distribution
- Zero-result searches
- Search conversion rate

### Dashboard: Infrastructure
- CPU usage by node
- Memory usage by node
- Pod count and restarts
- Network I/O
- Disk I/O
- Auto-scaling events

### Dashboard: Business Metrics
- Active users over time
- Parts viewed
- Add to cart events
- Checkout completion
- Revenue (if applicable)

## Alerting Rules

### Critical Alerts (Immediate Page)

```yaml
alerts:
  - name: ServiceDown
    condition: up == 0
    duration: 1m
    severity: critical
    action: Page on-call immediately

  - name: HighErrorRate
    condition: error_rate > 5%
    duration: 2m
    severity: critical
    action: Page on-call immediately

  - name: DatabaseDown
    condition: pg_up == 0
    duration: 30s
    severity: critical
    action: Page on-call immediately

  - name: HighLatency
    condition: http_request_duration_seconds_p99 > 5s
    duration: 5m
    severity: critical
    action: Page on-call
```

### Warning Alerts (Notification)

```yaml
alerts:
  - name: ElevatedErrorRate
    condition: error_rate > 1%
    duration: 5m
    severity: warning
    action: Slack notification

  - name: HighCPU
    condition: cpu_usage > 70%
    duration: 10m
    severity: warning
    action: Slack notification

  - name: HighMemory
    condition: memory_usage > 75%
    duration: 10m
    severity: warning
    action: Slack notification

  - name: DatabaseConnectionPoolHigh
    condition: pg_connections > 60%
    duration: 5m
    severity: warning
    action: Slack notification

  - name: CacheHitRateLow
    condition: redis_hit_rate < 90%
    duration: 15m
    severity: warning
    action: Slack notification
```

### Info Alerts (Logging Only)

```yaml
alerts:
  - name: DeploymentStarted
    condition: deployment_started == 1
    severity: info
    action: Log and Slack

  - name: ScalingEvent
    condition: hpa_scaling_event == 1
    severity: info
    action: Log and Slack

  - name: BackupCompleted
    condition: backup_completed == 1
    severity: info
    action: Log
```

## Alert Routing

```yaml
route:
  receiver: default-receiver
  group_by: [alertname, severity]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  
  routes:
    - match:
        severity: critical
      receiver: pagerduty-critical
      continue: true
      
    - match:
        severity: critical
      receiver: slack-critical
      
    - match:
        severity: warning
      receiver: slack-warning
      
    - match:
        severity: info
      receiver: slack-info

receivers:
  - name: pagerduty-critical
    pagerduty_configs:
      - service_key: ${PAGERDUTY_SERVICE_KEY}
        severity: critical
        
  - name: slack-critical
    slack_configs:
      - channel: '#alerts-critical'
        send_resolved: true
        
  - name: slack-warning
    slack_configs:
      - channel: '#alerts-warning'
        send_resolved: true
        
  - name: slack-info
    slack_configs:
      - channel: '#alerts-info'
```

## Log Aggregation

### Log Sources

| Source | Format | Retention |
|--------|--------|-----------|
| Application logs | JSON | 30 days |
| Access logs | Combined | 30 days |
| Kubernetes events | JSON | 7 days |
| Audit logs | JSON | 1 year |
| Security logs | JSON | 1 year |

### Log Levels

| Level | Description | Use Case |
|-------|-------------|----------|
| ERROR | Application errors | Errors requiring attention |
| WARN | Warning conditions | Potential issues |
| INFO | Informational | Normal operations |
| DEBUG | Debug information | Development only |

### Log Format

```json
{
  "timestamp": "2026-01-30T10:30:00Z",
  "level": "INFO",
  "service": "parts-api",
  "trace_id": "abc123",
  "span_id": "def456",
  "message": "Parts search completed",
  "duration_ms": 45,
  "user_id": "user123",
  "search_query": "brake pads",
  "results_count": 150
}
```

### Log Queries

#### Find Errors
```logql
{service="parts-api"} |= "error" | json | level="ERROR"
```

#### Slow Requests
```logql
{service="parts-api"} | json | duration_ms > 1000
```

#### User Activity
```logql
{service="parts-api"} | json | user_id="user123"
```

## Performance Baseline

### Established Baselines

| Metric | Normal Range | Alert Threshold |
|--------|--------------|-----------------|
| Request Rate | 500-1500 req/s | < 100 or > 3000 |
| P95 Latency | 200-400ms | > 500ms |
| Error Rate | 0.01-0.05% | > 0.1% |
| CPU Usage | 30-50% | > 70% |
| Memory Usage | 50-65% | > 75% |

### Seasonal Adjustments
- Business hours: Higher traffic expected
- Marketing campaigns: Temporarily adjust alert thresholds
- Maintenance windows: Suppress alerts

## On-Call Procedures

### Alert Response

1. **Acknowledge** alert within 5 minutes
2. **Assess** severity and impact
3. **Communicate** status in Slack
4. **Investigate** using dashboards and logs
5. **Mitigate** using runbooks
6. **Resolve** and update status
7. **Document** in post-incident report

### Handoff Procedure

1. Review active incidents
2. Review recent deployments
3. Review scheduled maintenance
4. Exchange contact information
5. Confirm PagerDuty rotation

### Alert Fatigue Prevention

- Review alert accuracy monthly
- Tune thresholds based on false positives
- Consolidate related alerts
- Silence known issues with tickets

## Testing Alerts

### Monthly Fire Drill

1. Trigger test alert
2. Verify PagerDuty notification
3. Verify Slack notification
4. Confirm runbook links work
5. Document results

### Alert Validation Checklist

- [ ] Critical alerts page on-call
- [ ] Warning alerts notify Slack
- [ ] Alert descriptions are clear
- [ ] Runbook links are current
- [ ] Escalation paths work

## Appendix

### Grafana Dashboard Access
- URL: https://grafana.parts-finder.internal
- SSO: Enabled
- Guest: Read-only access to public dashboards

### Prometheus Query Examples

```promql
# Request rate
rate(http_requests_total[5m])

# Error rate
sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))

# P95 latency
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))

# CPU by pod
sum(rate(container_cpu_usage_seconds_total[5m])) by (pod)
```

### Related Documents

- [Incident Response Runbook](../runbooks/incident-response.md)
- [On-Call Schedule](../runbooks/on-call-schedule.md)
- [Alert Tuning Guide](../runbooks/alert-tuning.md)
