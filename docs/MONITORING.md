# Monitoring Guide

## Metrics

Prometheus metrics are exposed at:

- `GET /api/metrics`

Key series:

- `http_request_total{method,route,status_code}`
- `http_request_duration_seconds_bucket{method,route,status_code}`
- `http_error_total{method,route,status_code,error_code}`

## Dashboards

The app includes lightweight admin views:

- `/admin/monitoring`
- `/admin/performance`
- `/admin/errors`
- `/admin/health`

For production dashboards, prefer **Grafana**:

1. Add Prometheus as a data source.
2. Create panels for request rate, error rate, and latency percentiles (p50/p95/p99).

## Alerting

Baseline rules are defined in `/lib/monitoring/alerts.ts`.

Recommended thresholds:

- Error rate > 5% for 5 minutes (high)
- P95 latency > 2s for 5 minutes (medium)
- Any critical/fatal error (critical)

## Investigation workflow

1. Start from alert (time window, affected endpoint).
2. Use `x-request-id` to correlate:
   - API error response
   - logs
   - error tracking event
3. Validate health endpoints.
4. If needed, create an incident and draft a post-mortem.
