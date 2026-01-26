# Grafana Dashboards (Guidance)

Phase 15 requires a small set of high-signal dashboards that support fast triage.

## Recommended dashboards
1. **API Overview**
   - RPS, p95/p99 latency, 4xx/5xx, saturation (CPU/mem), top endpoints
2. **Database**
   - connections (in use/max), slow queries, lock waits, replication lag, CPU/IO
3. **Cache (Redis/Memcached)**
   - hit rate, evictions, memory, latency
4. **Queues/Workers**
   - queue depth, processing time, retries/DLQ rate
5. **Third-party Integrations**
   - p95 latency, error rate, timeout rate by partner
6. **CDN**
   - hit ratio, origin latency, edge latency, origin error rate

## Import/export
- Store exported dashboards under `observability/grafana/dashboards/`.
- Prefer dashboards that are **templated** by `service`, `environment`, and `region` variables.
