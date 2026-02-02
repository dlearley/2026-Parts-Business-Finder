# Parts Customer Finder – Analytics (Phase 16.1)

This repo currently contains the foundational local development setup for the Phase 16.1 analytics data pipeline:

- **Event streaming (MVP)**: Redis Streams
- **Warehouse**: ClickHouse
- **Batch orchestration**: Airflow
- **Real-time ingestion service**: `analytics-consumer` (Redis Streams → ClickHouse)
- **Observability**: Prometheus + Grafana

## Quickstart (local)

```bash
docker compose up --build
```

### URLs

- Airflow UI: http://localhost:8080 (admin/admin)
- ClickHouse HTTP: http://localhost:8123
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3000 (admin/admin)

## Publishing events (example)

Redis Streams expects messages with either a `json` field containing a JSON object, or an `event` field. Example:

```bash
redis-cli XADD search-events * json '{"event_type":"search_performed","user_id":"u1","session_id":"s1","search_query":"brake pads","filters":{"make":"honda"},"num_results":12,"execution_time_ms":34,"timestamp":"2026-02-02T00:00:00Z"}'
```

The consumer will insert each event into ClickHouse `analytics.events_raw`.
