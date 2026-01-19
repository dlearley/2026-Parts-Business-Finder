# Monitoring & Alerting Runbook

## Overview

Guide for monitoring system health, interpreting metrics, responding to alerts, and maintaining observability systems.

## Monitoring Architecture

- **Metrics**: Prometheus/Datadog
- **Logs**: ELK Stack/CloudWatch Logs
- **Tracing**: Jaeger/OpenTelemetry
- **Dashboards**: Grafana/Datadog
- **Alerting**: AlertManager/PagerDuty

## Key Dashboards

### System Overview Dashboard
**URL**: [Monitoring System URL]/dashboards/system-overview

**Metrics**:
- Request rate (requests/second)
- Error rate (%)
- Response time P50/P95/P99
- System availability (%)
- Active users

### Application Performance Dashboard
**URL**: [Monitoring System URL]/dashboards/app-performance

**Metrics**:
- API endpoint latency
- Database query performance
- Cache hit rate
- External API latency
- Background job queue depth

### Infrastructure Dashboard
**URL**: [Monitoring System URL]/dashboards/infrastructure

**Metrics**:
- CPU utilization (%)
- Memory utilization (%)
- Disk I/O
- Network throughput
- Pod/container health

### Database Dashboard
**URL**: [Monitoring System URL]/dashboards/database

**Metrics**:
- Connection count
- Query latency
- Replication lag
- Disk usage
- Slow query count

## Alert Response Procedures

### Critical Alerts (P0)

#### Alert: Service Down
**Condition**: No successful health checks for 2 minutes

**Response**:
```bash
# 1. Check service status
kubectl get pods -n production -l app=main-app

# 2. Check logs
kubectl logs -l app=main-app --tail=100

# 3. Check recent deployments
kubectl rollout history deployment/app-deployment -n production

# 4. If recent deployment, consider rollback
kubectl rollout undo deployment/app-deployment -n production

# 5. If not deployment related, check infrastructure
kubectl get nodes
kubectl top nodes
```

#### Alert: High Error Rate (>1%)
**Condition**: Error rate above 1% for 3 minutes

**Response**:
```bash
# 1. Check error logs
kubectl logs -l app=main-app | grep ERROR | tail -50

# 2. Identify error pattern
# 3. Check recent changes
# 4. Check database connectivity
curl https://api.example.com/health/db

# 5. Consider rollback if recent deployment
```

#### Alert: Database Down
**Condition**: Database health check failing

**Response**:
```bash
# 1. Check database status
psql -h $DB_HOST -U $DB_USER -c "SELECT 1"

# 2. Check database server
kubectl get pods -l app=database -n production

# 3. Check connection pool
# 4. Consider failover to replica if primary is down
# 5. Escalate to DBA immediately
```

### High Priority Alerts (P1)

#### Alert: High Response Time
**Condition**: P95 response time > 2x SLO for 5 minutes

**Response**:
```bash
# 1. Check resource utilization
kubectl top pods -n production

# 2. Check database slow queries
# 3. Check cache hit rate
# 4. Consider scaling horizontally
kubectl scale deployment app-deployment --replicas=10 -n production

# 5. Investigate root cause for long-term fix
```

#### Alert: Low Disk Space
**Condition**: Disk usage > 80%

**Response**:
```bash
# 1. Check disk usage
df -h

# 2. Identify large files/logs
du -sh /* | sort -h

# 3. Clean up old logs
find /var/log -name "*.log" -mtime +7 -delete

# 4. Rotate logs
logrotate -f /etc/logrotate.conf

# 5. Scale storage if needed
```

## Common Metrics & Thresholds

| Metric | SLO Target | Warning Threshold | Critical Threshold |
|--------|------------|-------------------|-------------------|
| Availability | 99.9% | <99.5% | <99% |
| Error Rate | <0.1% | >0.5% | >1% |
| P95 Response Time | <200ms | >300ms | >500ms |
| P99 Response Time | <500ms | >750ms | >1000ms |
| CPU Utilization | <70% | >80% | >90% |
| Memory Utilization | <80% | >85% | >95% |
| Disk Usage | <80% | >85% | >90% |
| Database Connections | <80% | >85% | >95% of max |

## Log Analysis

### Access Application Logs
```bash
# Kubernetes logs
kubectl logs -l app=main-app --tail=100 -n production

# Follow logs in real-time
kubectl logs -l app=main-app -f -n production

# Logs for specific pod
kubectl logs pod-name -n production

# Previous pod logs (after crash)
kubectl logs pod-name --previous -n production
```

### Search Logs (ELK/Splunk)
```
# Find errors in last hour
level:ERROR AND timestamp:[now-1h TO now]

# Find slow API requests
api.duration:>1000 AND timestamp:[now-15m TO now]

# Find specific user activity
user.id:12345 AND timestamp:[now-24h TO now]

# Find database errors
message:*database* AND level:ERROR
```

### Common Log Patterns
- `ERROR` - Application errors
- `WARN` - Warnings that may need attention
- `DATABASE` - Database-related logs
- `API` - API request/response logs
- `AUTH` - Authentication logs

## Creating Custom Alerts

### Example: High API Latency Alert
```yaml
# Prometheus alert rule
- alert: HighAPILatency
  expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 0.5
  for: 5m
  labels:
    severity: warning
  annotations:
    summary: "High API latency detected"
    description: "P95 latency is {{ $value }}s (threshold: 0.5s)"
```

### Example: High Memory Usage Alert
```yaml
- alert: HighMemoryUsage
  expr: (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes > 0.9
  for: 5m
  labels:
    severity: critical
  annotations:
    summary: "High memory usage on {{ $labels.instance }}"
    description: "Memory usage is {{ $value | humanizePercentage }}"
```

## Troubleshooting Monitoring System

### Metrics Not Collecting
```bash
# Check Prometheus targets
curl http://prometheus:9090/api/v1/targets

# Check metric exporters
kubectl get pods -l app=metrics-exporter

# Verify network connectivity
# Check firewall rules
```

### Alerts Not Firing
```bash
# Check alert rules
curl http://prometheus:9090/api/v1/rules

# Check AlertManager status
curl http://alertmanager:9093/api/v1/status

# Verify notification channels configured
```

## Related Documents
- [Incident Response Runbook](./incident-response.md)
- [Performance Troubleshooting Runbook](./performance-troubleshooting.md)
- [On-Call SOP](../sops/on-call.md)
