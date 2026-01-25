# 14.1A-I – Monitoring & Alerting Verification

## Document control

| Field | Value |
|---|---|
| Version | 0.1 |
| Date | YYYY-MM-DD |
| Environment | Production-equivalent (name/ID) |
| Observability stack | (Prometheus/Grafana/Datadog/New Relic/etc.) |
| Owner |  |
| Reviewers |  |

## Executive summary

| Area | Status (Pass/Fail/At Risk) | Notes / Blockers |
|---|---:|---|
| Metrics coverage |  |  |
| Logs coverage |  |  |
| Tracing coverage |  |  |
| Dashboards |  |  |
| Alerting rules |  |  |
| Notification channels |  |  |
| SLA/SLO reporting |  |  |

## 1) Monitoring coverage map

### Infrastructure

| Component | Metrics | Logs | Alerts | Dashboard | Evidence |
|---|---:|---:|---:|---:|---|
| Compute (VM/containers) |  |  |  |  |  |
| Load balancer |  |  |  |  |  |
| CDN |  |  |  |  |  |
| Network (NAT/DNS) |  |  |  |  |  |
| Storage |  |  |  |  |  |

### APIs / Services

| Service | Golden signals (latency/traffic/errors/saturation) | Health checks | Dashboard | Evidence |
|---|---|---|---|---|
| API gateway |  |  |  |  |
| Service A |  |  |  |  |

### Database

| DB | Metrics (CPU/IO/locks/lag) | Logs | Alerts | Dashboard | Evidence |
|---|---|---|---|---|
| Primary |  |  |  |  |
| Replica |  |  |  |  |

## 2) Centralized logging

Checklist:

- [ ] All services ship logs to a centralized sink
- [ ] Logs include correlation IDs / request IDs
- [ ] PII is not logged
- [ ] Log retention meets policy
- [ ] Access controls applied (least privilege)

## 3) Dashboards

Checklist:

- [ ] Real-time dashboards exist for: infra, API gateway, core services, DB
- [ ] Dashboards include p50/p95/p99 latency and error rate
- [ ] Dashboards include saturation (CPU/memory/queue depth/connections)
- [ ] Key business KPIs (if applicable) are visible

Dashboard links:

- ___

## 4) Alerting rules

Checklist:

- [ ] Alerts cover: availability, latency, error rates, saturation
- [ ] Alerts are actionable (clear message + runbook)
- [ ] Alerts have correct severity and escalation
- [ ] Alerts avoid noise (dedupe, grouping, sensible thresholds)

### Alert test results

| Alert | How tested | Expected | Observed | Pass/Fail | Evidence |
|---|---|---|---|---:|---|
| API error rate high | induce 5xx | page on-call |  |  |  |
| DB replication lag | pause replica apply | warn/page |  |  |  |

## 5) Notification channels

Checklist:

- [ ] On-call paging configured (PagerDuty/OpsGenie/etc.)
- [ ] Team channel notifications configured (Slack/Teams)
- [ ] Email notifications configured (optional)
- [ ] DR/incident bridge process documented

Test results:

| Channel | Test | Pass/Fail | Evidence |
|---|---|---:|---|
| Paging | fire test alert |  |  |
| Slack | fire test alert |  |  |

## 6) SLA/SLO tracking and reporting

Checklist:

- [ ] SLO definitions documented (SLI, threshold, window)
- [ ] Error budgets tracked
- [ ] Reporting cadence defined

SLO list:

| SLO | Target | Window | Current | Evidence |
|---|---:|---|---:|---|
| API availability | 99.9% | 30d |  |  |

## Open issues / risks

| ID | Severity | Description | Owner | ETA |
|---|---:|---|---|---|
|  |  |  |  |  |
