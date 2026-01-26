# Baseline Metrics Document (Template)

**Baseline window:** Week 1–2 post-launch (YYYY-MM-DD → YYYY-MM-DD)  
**Prepared by:** <name>  
**Data sources:** (Grafana dashboards, Prometheus, APM, logs, DB monitoring, CDN analytics)

## 1) Objectives
- Establish **normal operating ranges** for availability, latency, throughput, errors, and resource utilization.
- Capture **peak vs off-peak** behavior.
- Provide inputs to **alert tuning** and **capacity planning**.

## 2) Workload characterization
- Peak hours (local time):
- Off-peak hours:
- Special events / promotions:
- Request mix (% by endpoint group):
- User activity patterns (sessions, active users):

## 3) Availability

| Service / Component | Uptime % | Outage minutes | Notes |
|---|---:|---:|---|
| API Gateway | | | |
| App services | | | |
| Database | | | |
| Cache | | | |
| Queue | | | |
| Third-party A | | | |
| CDN | | | |

## 4) Latency (p50/p95/p99)

| Service / Endpoint group | p50 | p95 | p99 | Notes |
|---|---:|---:|---:|---|
| API overall | | | | |
| /auth/* | | | | |
| /search/* | | | | |
| /checkout/* (if applicable) | | | | |
| Third-party A | | | | |

## 5) Throughput

| Metric | Peak | Typical peak | Off-peak | Notes |
|---|---:|---:|---:|---|
| Requests/sec | | | | |
| Transactions/sec | | | | |
| Queue messages/sec | | | | |

## 6) Error rates

| Component | Avg 4xx | Avg 5xx | Max spike | Top error classes | Notes |
|---|---:|---:|---:|---|---|
| API | | | | | |
| Workers | | | | | |
| Integrations | | | | | |

## 7) Resource utilization profiles

| Service | CPU (avg/p95/peak) | Memory (avg/p95/peak) | Disk I/O notes | Network notes |
|---|---|---|---|---|
| API | | | | |
| Workers | | | | |
| DB | | | | |
| Cache | | | | |

## 8) Database performance
- Connection pool: avg / peak / saturation events
- Slow queries (top N):
- Lock waits / deadlocks:
- Replication lag (if applicable):

## 9) Cache performance
- Hit rate (avg/p95/lowest):
- Eviction rate / memory pressure:

## 10) Third-party integration baselines

| Partner | Availability | p95 latency | Error rate | Timeouts | Notes |
|---|---:|---:|---:|---:|---|
|  |  |  |  |  |  |

## 11) Normal operating ranges (for alert tuning)
Define week-2 tuned thresholds based on observed behavior.

| Metric | Normal range | Proposed warning | Proposed critical | Rationale |
|---|---|---|---|---|
| API p95 latency | | | | |
| API 5xx rate | | | | |
| DB replication lag | | | | |
| Queue depth | | | | |

## 12) Baseline sign-off
- Ops: ____________________
- Eng: ____________________
- Product: ____________________
