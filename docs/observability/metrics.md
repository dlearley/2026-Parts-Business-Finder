# Metrics Guide

We use Prometheus and `prom-client` for metrics collection.

## Standard HTTP Metrics

- `http_requests_total`: Total count of HTTP requests (labels: `method`, `route`, `status_code`).
- `http_request_duration_seconds`: Histogram of request durations.
- `http_requests_in_progress`: Gauge of current active requests.

## Business Metrics

- `product_searches_total`: Number of searches performed (labels: `category`, `region`).
- `conversions_total`: Number of orders or quotes (labels: `type`).
- `parts_listed_total`: Current number of parts in the catalog.

## Database Metrics

- `db_query_duration_seconds`: Histogram of Prisma query durations.
- `db_connection_pool_size`: Current connections in the pool (labels: `state`).
- `db_slow_queries_total`: Count of queries exceeding 500ms.

## Cache Metrics

- `cache_hit_miss_total`: Cache performance (labels: `result`).
- `cache_memory_usage_bytes`: Memory consumed by Redis/cache.

## Scraping

Metrics are exposed at `/metrics` and scraped by Prometheus every 15 seconds.
