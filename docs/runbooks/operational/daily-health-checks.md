---
owner: sre
last_updated: 2026-01-27
severity: sev-3
---

# Daily health checks

## Purpose
Validate that core customer journeys and critical dependencies are healthy.

## Audience
On-call engineer / SRE.

## Time estimate
10–20 minutes.

## Prerequisites
- Access to dashboards (metrics/logs/traces)
- Access to Kubernetes/compute environment
- Access to status pages for third-party providers

## Procedure
1. Check uptime SLO dashboards for the last 24h (API, web, search).
2. Confirm error budget burn is normal.
3. Validate synthetic checks (login, search, checkout) are passing.
4. Check background jobs queue depth and retry rates.
5. Check database health: connections, replication lag, slow queries.
6. Check cache: hit rate, evictions, memory usage.
7. Check search: indexing backlog, query latency, cluster health.
8. Review recent deploys and alerts; note any open incidents.

## Validation
- No active sev-1/sev-2 incidents.
- Latency and error rates within baseline.

## Escalation
If any component is degraded for >15 minutes or impacting customers, open an incident and follow:
- [Incident response quick guide](../emergency-procedures/incident-response-quick-guide.md)
