# Database Monitoring Guide - 2026 Parts Business Finder

## Overview

This document outlines the comprehensive monitoring strategy for the 2026 Parts Business Finder database infrastructure. The goal is to provide real-time visibility into database performance and enable proactive identification of issues before they impact users.

## Monitoring Architecture

### Monitoring Stack

```
┌─────────────────────────────────────────────────────────────┐
│                   Visualization Layer                      │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐│
│  │   Grafana       │  │   AlertManager  │  │   Kibana    ││
│  │   Dashboards    │  │   Notifications │  │   Logs      ││
│  └─────────────────┘  └─────────────────┘  └─────────────┘│
├─────────────────────────────────────────────────────────────┤
│                  Data Collection Layer                    │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐│
│  │   Prometheus    │  │   Node Exporter │  │   pg_exporter││
│  │   Metrics       │  │   System Stats  │  │   PostgreSQL││
│  └─────────────────┘  └─────────────────┘  └─────────────┘│
├─────────────────────────────────────────────────────────────┤
│                     Database Layer                       │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────┐│
│  │   PostgreSQL    │  │   Redis Cache   │  │   PgBouncer ││
│  │   Performance   │  │   Performance   │  │   Pool      ││
│  └─────────────────┘  └─────────────────┘  └─────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## Key Performance Indicators (KPIs)

### Primary Metrics

| Metric | Target | Warning | Critical | Description |
|--------|---------|---------|----------|-------------|
| Query Response Time (p50) | <30ms | >50ms | >100ms | Median query execution time |
| Query Response Time (p95) | <50ms | >100ms | >200ms | 95th percentile query time |
| Query Response Time (p99) | <100ms | >200ms | >500ms | 99th percentile query time |
| Cache Hit Rate | >85% | <80% | <70% | Redis cache effectiveness |
| Connection Pool Utilization | 50-70% | >80% | >90% | PgBouncer connection usage |
| Database CPU Usage | <50% | >70% | >85% | PostgreSQL CPU utilization |
| Memory Usage | <70% | >80% | >90% | System memory utilization |
| Disk I/O Latency | <5ms | >10ms | >20ms | Storage performance |
| Replication Lag | <100ms | >500ms | >1s | Read replica synchronization |

### Database Health Metrics

| Metric | Good | Warning | Critical | Action Required |
|--------|------|---------|----------|----------------|
| Cache Hit Ratio | >95% | 90-95% | <90% | Check query patterns |
| Table Bloat | <5% | 5-20% | >20% | Run VACUUM |
| Autovacuum Backlog | None | <24h | >24h | Manual vacuum needed |
| Index Usage | >95% | 80-95% | <80% | Review indexes |
| Connection Count | 50-150 | 150-180 | >180 | Scale connections |

## Grafana Dashboard Configuration

### Dashboard Overview

The main database dashboard (`database-dashboard.json`) includes the following panels:

#### 1. Database Health Overview
- **Database Status**: Connection status and uptime
- **Active Connections**: Current connection count vs. maximum
- **Insert/Update Rates**: Database write operations per second

#### 2. Query Performance
- **Query Response Time**: P50, P95, P99 response times
- **Query Throughput**: Queries per second
- **Slow Query Count**: Number of queries exceeding thresholds

#### 3. Connection Pool Status
- **Pool Utilization**: Active vs. idle connections
- **Pool Efficiency**: Connection reuse statistics
- **Wait Time**: Time spent waiting for connections

#### 4. Cache Performance
- **Cache Hit Ratio**: Redis cache effectiveness
- **Memory Usage**: Redis memory consumption
- **Key Expiration**: Cache eviction patterns

#### 5. System Resources
- **CPU Usage**: PostgreSQL and system CPU utilization
- **Memory Usage**: Database and system memory consumption
- **Disk I/O**: Storage performance metrics

#### 6. Replication Health
- **Replication Lag**: Delay between primary and replicas
- **WAL Generation**: Write-ahead log production rate
- **Replica Status**: Health of read replicas

### Dashboard Variables

```json
{
  "templating": {
    "list": [
      {
        "name": "environment",
        "type": "custom",
        "options": ["production", "staging", "development"]
      },
      {
        "name": "database",
        "type": "custom", 
        "query": "parts_finder_prod,parts_finder_staging"
      }
    ]
  }
}
```

## Prometheus Metrics

### PostgreSQL Metrics

#### Database Connection Metrics
```promql
# Active connections
postgresql_stat_activity_count

# Connection states
postgresql_stat_activity{state="active"}
postgresql_stat_activity{state="idle"}
postgresql_stat_activity{state="idle in transaction"}

# Connection pool utilization
pgbouncer_pools_server_idle
pgbouncer_pools_server_used
```

#### Query Performance Metrics
```promql
# Query execution times (histograms)
histogram_quantile(0.50, rate(postgresql_stat_statements_mean_time_bucket[5m]))
histogram_quantile(0.95, rate(postgresql_stat_statements_mean_time_bucket[5m]))
histogram_quantile(0.99, rate(postgresql_stat_statements_mean_time_bucket[5m]))

# Query throughput
rate(postgresql_stat_statements_calls[5m])

# Slow query rate
rate(postgresql_stat_statements_calls{mean_time="100"}[5m])
```

#### Database Health Metrics
```promql
# Cache hit ratio
rate(postgresql_stat_database_blks_hit[5m]) / 
(rate(postgresql_stat_database_blks_hit[5m]) + rate(postgresql_stat_database_blks_read[5m]))

# Table sizes
postgresql_stat_user_tables_size_bytes

# Index usage
rate(postgresql_stat_user_indexes_idx_scan[5m])

# Vacuum activity
rate(postgresql_stat_user_tables_autovacuum_count[5m])
```

### Redis Metrics

#### Cache Performance
```promql
# Cache hit rate
redis_keyspace_hits_total / (redis_keyspace_hits_total + redis_keyspace_misses_total)

# Memory usage
redis_memory_used_bytes
redis_memory_used_bytes / redis_memory_max_bytes

# Key operations
rate(redis_keyspace_hits_total[5m])
rate(redis_keyspace_misses_total[5m])
```

#### Connection Metrics
```promql
# Connected clients
redis_connected_clients

# Command operations
rate(redis_commands_processed_total[5m])

# Network I/O
rate(redis_net_input_bytes_total[5m])
rate(redis_net_output_bytes_total[5m])
```

## Alert Rules and Thresholds

### Critical Alerts

```yaml
groups:
- name: database_performance
  rules:
  
  # High query response time
  - alert: HighQueryResponseTime
    expr: histogram_quantile(0.95, rate(postgresql_stat_statements_mean_time_bucket[5m])) > 200
    for: 2m
    labels:
      severity: critical
    annotations:
      summary: "High query response time detected"
      description: "P95 query response time is {{ $value }}ms"
      
  # Low cache hit rate
  - alert: LowCacheHitRate
    expr: (rate(redis_keyspace_hits_total[5m]) / (rate(redis_keyspace_hits_total[5m]) + rate(redis_keyspace_misses_total[5m]))) < 0.70
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "Low Redis cache hit rate"
      description: "Cache hit rate is {{ $value | humanizePercentage }}"
      
  # High connection pool utilization
  - alert: HighConnectionPoolUtilization
    expr: (postgresql_stat_activity_count / postgresql_max_connections) > 0.90
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "High connection pool utilization"
      description: "Connection pool is {{ $value | humanizePercentage }} full"
      
  # Replication lag
  - alert: HighReplicationLag
    expr: postgresql_replication_lag_seconds > 1
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "High replication lag"
      description: "Replication lag is {{ $value }}s"
      
  # Database connection issues
  - alert: DatabaseDown
    expr: postgresql_up == 0
    for: 30s
    labels:
      severity: critical
    annotations:
      summary: "Database is down"
      description: "PostgreSQL database is not responding"
```

### Warning Alerts

```yaml
- name: database_performance_warnings
  rules:
  
  # Increased slow query rate
  - alert: IncreasedSlowQueryRate
    expr: rate(postgresql_stat_statements_calls{mean_time="100"}[5m]) > 10
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "Increased slow query rate"
      description: "Slow query rate is {{ $value }} queries/second"
      
  # Cache hit rate degradation
  - alert: CacheHitRateDegradation
    expr: (rate(redis_keyspace_hits_total[5m]) / (rate(redis_keyspace_hits_total[5m]) + rate(redis_keyspace_misses_total[5m]))) < 0.80
    for: 10m
    labels:
      severity: warning
    annotations:
      summary: "Cache hit rate below target"
      description: "Cache hit rate is {{ $value | humanizePercentage }}"
      
  # High memory usage
  - alert: HighMemoryUsage
    expr: (redis_memory_used_bytes / redis_memory_max_bytes) > 0.80
    for: 10m
    labels:
      severity: warning
    annotations:
      summary: "High Redis memory usage"
      description: "Redis memory usage is {{ $value | humanizePercentage }}"
```

## Performance Monitoring Queries

### Real-Time Performance Analysis

```sql
-- Current running queries
SELECT 
    pid,
    usename,
    application_name,
    client_addr,
    state,
    EXTRACT(EPOCH FROM (now() - query_start)) as query_duration_seconds,
    LEFT(query, 200) as query_preview,
    CASE 
        WHEN EXTRACT(EPOCH FROM (now() - query_start)) > 300 THEN 'CRITICAL'
        WHEN EXTRACT(EPOCH FROM (now() - query_start)) > 60 THEN 'HIGH'
        WHEN EXTRACT(EPOCH FROM (now() - query_start)) > 10 THEN 'MEDIUM'
        ELSE 'NORMAL'
    END as severity
FROM pg_stat_activity 
WHERE 
    datname = current_database()
    AND state != 'idle'
    AND query_start < now() - interval '5 seconds'
ORDER BY query_start;

-- Top 10 slowest queries
SELECT 
    query,
    calls,
    ROUND(mean_time::numeric, 2) as avg_time_ms,
    ROUND(total_time::numeric, 2) as total_time_ms,
    rows,
    CASE 
        WHEN mean_time > 1000 THEN 'CRITICAL'
        WHEN mean_time > 500 THEN 'HIGH'
        WHEN mean_time > 100 THEN 'MEDIUM'
        ELSE 'LOW'
    END as performance_category
FROM pg_stat_statements 
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
ORDER BY mean_time DESC
LIMIT 10;
```

### Database Health Check

```sql
-- Comprehensive health check
SELECT json_build_object(
    'timestamp', now(),
    'database', current_database(),
    'connections', json_build_object(
        'total', COUNT(*)::int,
        'active', COUNT(CASE WHEN state = 'active' THEN 1 END)::int,
        'idle', COUNT(CASE WHEN state = 'idle' THEN 1 END)::int
    ),
    'cache_performance', (
        SELECT json_build_object(
            'hit_ratio', ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2),
            'status', CASE 
                WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.95 THEN 'EXCELLENT'
                WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.90 THEN 'GOOD'
                WHEN blks_hit::numeric / (blks_hit + blks_read) > 0.80 THEN 'ACCEPTABLE'
                ELSE 'POOR'
            END
        )
        FROM pg_stat_database 
        WHERE datname = current_database()
    ),
    'uptime', EXTRACT(EPOCH FROM (now() - pg_postmaster_start_time()))::int
) as database_health;
```

## Log Analysis and Monitoring

### PostgreSQL Log Analysis

```bash
# Analyze slow queries from PostgreSQL logs
grep "duration:" /var/log/postgresql/postgresql-*.log | \
awk '{print $6}' | \
sort -n | \
awk '{
    if ($1 <= 50) good++;
    else if ($1 <= 100) warning++;
    else if ($1 <= 1000) critical++;
    else critical_high++;
    total++;
}
END {
    print "Query Performance Analysis:";
    print "Good (≤50ms):", good, "(" good/total*100 "%)";
    print "Warning (50-100ms):", warning, "(" warning/total*100 "%)";
    print "Critical (100-1000ms):", critical, "(" critical/total*100 "%)";
    print "Critical High (>1000ms):", critical_high, "(" critical_high/total*100 "%)";
}'

# Monitor connection patterns
grep "connection authorized" /var/log/postgresql/postgresql-*.log | \
awk '{print $1, $2}' | \
sort | \
uniq -c | \
sort -rn | \
head -20
```

### Redis Log Analysis

```bash
# Monitor Redis slow log
redis-cli SLOWLOG GET 10

# Check Redis memory usage
redis-cli INFO MEMORY | grep used_memory_human

# Monitor Redis connections
redis-cli INFO CLIENTS
```

## Monitoring Setup Instructions

### 1. Prometheus Configuration

```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "database_alerts.yml"

scrape_configs:
  - job_name: 'postgresql'
    static_configs:
      - targets: ['localhost:9187']
    scrape_interval: 15s
    
  - job_name: 'redis'
    static_configs:
      - targets: ['localhost:9121']
    scrape_interval: 15s
    
  - job_name: 'pgbouncer'
    static_configs:
      - targets: ['localhost:9127']
    scrape_interval: 15s
```

### 2. Grafana Dashboard Import

```bash
# Import dashboard
curl -X POST \
  http://admin:admin@grafana:3000/api/dashboards/db \
  -H 'Content-Type: application/json' \
  -d @monitoring/database-dashboard.json
```

### 3. AlertManager Configuration

```yaml
# alertmanager.yml
global:
  slack_api_url: 'YOUR_SLACK_WEBHOOK_URL'

route:
  group_by: ['alertname']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 1h
  receiver: 'web.hook'
  routes:
  - match:
      severity: critical
    receiver: 'critical-alerts'
  - match:
      severity: warning
    receiver: 'warning-alerts'

receivers:
- name: 'web.hook'
  webhook_configs:
  - url: 'http://localhost:5001/'

- name: 'critical-alerts'
  slack_configs:
  - channel: '#database-alerts'
    title: 'Database Alert: {{ .GroupLabels.alertname }}'
    text: '{{ range .Alerts }}{{ .Annotations.summary }}{{ end }}'
    
- name: 'warning-alerts'
  email_configs:
  - to: 'team@parts-finder.com'
    subject: 'Database Warning: {{ .GroupLabels.alertname }}'
```

## Performance Baseline Establishment

### Baseline Collection Process

```sql
-- Establish performance baseline
WITH performance_baseline AS (
  SELECT 
    now() as baseline_timestamp,
    -- Query performance
    (SELECT ROUND(AVG(mean_time), 2) FROM pg_stat_statements) as avg_query_time,
    (SELECT PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY mean_time) FROM pg_stat_statements) as p95_query_time,
    -- Cache performance
    ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2) as cache_hit_ratio,
    -- Connection stats
    (SELECT COUNT(*) FROM pg_stat_activity WHERE state = 'active') as active_connections,
    (SELECT COUNT(*) FROM pg_stat_activity) as total_connections,
    -- Resource usage
    (SELECT pg_database_size(current_database()) / 1024 / 1024 / 1024) as database_size_gb
  FROM pg_stat_database 
  WHERE datname = current_database()
)
INSERT INTO performance_baselines (
  timestamp, avg_query_time, p95_query_time, cache_hit_ratio,
  active_connections, total_connections, database_size_gb
)
SELECT * FROM performance_baseline;
```

### Baseline Monitoring Query

```sql
-- Compare current performance to baseline
SELECT 
  now() as current_time,
  pb.timestamp as baseline_time,
  ROUND(AVG(pss.mean_time), 2) as current_avg_query_time,
  pb.avg_query_time as baseline_avg_query_time,
  ROUND(AVG(pss.mean_time) - pb.avg_query_time, 2) as avg_query_time_delta,
  
  ROUND(blks_hit::numeric / (blks_hit + blks_read) * 100, 2) as current_cache_hit_ratio,
  pb.cache_hit_ratio as baseline_cache_hit_ratio,
  ROUND((blks_hit::numeric / (blks_hit + blks_read) * 100) - pb.cache_hit_ratio, 2) as cache_hit_ratio_delta
FROM pg_stat_statements pss
CROSS JOIN pg_stat_database psd
CROSS JOIN performance_baselines pb
WHERE psd.datname = current_database()
GROUP BY pb.timestamp, pb.avg_query_time, pb.cache_hit_ratio, psd.blks_hit, psd.blks_read;
```

## Troubleshooting Guide

### Common Performance Issues

#### 1. Slow Query Performance

**Symptoms:**
- High P95/P99 query times
- Increased slow query count
- User complaints about slow response

**Diagnosis:**
```sql
-- Identify slow queries
SELECT 
  query,
  calls,
  mean_time,
  total_time,
  rows,
  100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) as hit_percent
FROM pg_stat_statements 
WHERE mean_time > 100
ORDER BY mean_time DESC;

-- Check for missing indexes
SELECT 
  schemaname,
  tablename,
  seq_scan,
  seq_tup_read,
  idx_scan,
  idx_tup_fetch
FROM pg_stat_user_tables 
WHERE seq_scan > 1000
ORDER BY seq_tup_read DESC;
```

**Resolution:**
1. Add missing indexes
2. Optimize query structure
3. Update statistics
4. Consider query caching

#### 2. Connection Pool Saturation

**Symptoms:**
- High connection wait times
- Connection timeouts
- Pool utilization >90%

**Diagnosis:**
```sql
-- Check connection pool status
SELECT 
  state,
  COUNT(*) as connection_count,
  AVG(EXTRACT(EPOCH FROM (now() - state_change))) as avg_duration_in_state
FROM pg_stat_activity 
GROUP BY state;

-- Check PgBouncer stats
SHOW POOLS;
SHOW CLIENTS;
SHOW SERVERS;
```

**Resolution:**
1. Increase pool size
2. Optimize connection usage
3. Implement connection timeouts
4. Add connection monitoring

#### 3. Cache Performance Issues

**Symptoms:**
- Low cache hit rate
- High memory usage
- Slow cache operations

**Diagnosis:**
```bash
# Check Redis performance
redis-cli INFO STATS | grep keyspace_hits
redis-cli INFO MEMORY
redis-cli SLOWLOG GET 10

# Monitor cache operations
redis-cli MONITOR | head -100
```

**Resolution:**
1. Adjust cache TTL values
2. Increase Redis memory
3. Optimize cache key patterns
4. Implement cache warming

### Emergency Response Procedures

#### Database Performance Emergency

1. **Immediate Actions (0-5 minutes)**
   ```sql
   -- Kill long-running queries
   SELECT pg_terminate_backend(pid)
   FROM pg_stat_activity
   WHERE state = 'active'
   AND query_start < now() - interval '5 minutes';
   
   -- Check connection pool
   SELECT * FROM pg_stat_activity ORDER BY query_start;
   
   -- Clear cache if needed
   FLUSHDB; -- (Redis)
   ```

2. **Short-term Actions (5-15 minutes)**
   ```bash
   # Restart connection pool
   systemctl restart pgbouncer
   
   # Increase connections temporarily
   ALTER SYSTEM SET max_connections = '250';
   SELECT pg_reload_conf();
   ```

3. **Investigation (15-60 minutes)**
   - Analyze slow query logs
   - Check system resource usage
   - Review recent application changes
   - Examine query plan changes

#### Cache Performance Emergency

1. **Immediate Actions**
   ```bash
   # Clear problematic cache entries
   redis-cli FLUSHDB
   
   # Restart Redis if memory issues
   systemctl restart redis
   ```

2. **Short-term Actions**
   - Increase Redis memory allocation
   - Adjust eviction policies
   - Implement cache warming

## Monitoring Best Practices

### 1. Metric Collection Strategy

- **Granularity**: Collect high-frequency metrics (15s) for critical metrics
- **Retention**: Keep detailed metrics for 7 days, aggregated for 90 days
- **Coverage**: Monitor all database components (PostgreSQL, Redis, PgBouncer)

### 2. Alert Management

- **Noise Reduction**: Use appropriate alert thresholds
- **Escalation**: Implement clear escalation paths
- **Maintenance Windows**: Schedule maintenance to avoid false alerts

### 3. Dashboard Organization

- **User Roles**: Different dashboards for different user types
- **Priority Ordering**: Most critical metrics prominently displayed
- **Historical Context**: Include baseline comparisons

### 4. Performance Monitoring

- **Continuous Monitoring**: 24/7 monitoring of all key metrics
- **Proactive Alerts**: Alert before user impact
- **Regular Reviews**: Weekly performance review meetings

## Future Enhancements

### Planned Improvements

1. **Machine Learning**: Predictive alerts based on historical patterns
2. **Advanced Analytics**: Query pattern analysis and optimization recommendations
3. **Distributed Monitoring**: Multi-region monitoring and alerting
4. **Performance Testing**: Automated performance regression testing

### Technology Roadmap

- **Prometheus Remote Write**: Long-term metric storage
- **Grafana Plugins**: Custom visualization plugins
- **Alert Correlation**: Intelligent alert grouping and suppression

---

*Last Updated: 2026-01-22*
*Version: 1.0*