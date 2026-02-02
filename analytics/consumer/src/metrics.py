from __future__ import annotations

from prometheus_client import Counter, Gauge, Histogram


events_consumed_total = Counter(
    "analytics_events_consumed_total",
    "Total number of events consumed from Redis Streams",
    labelnames=("stream",),
)

events_inserted_total = Counter(
    "analytics_events_inserted_total",
    "Total number of events inserted into ClickHouse",
    labelnames=("table",),
)

insert_failures_total = Counter(
    "analytics_insert_failures_total",
    "Total number of ClickHouse insert failures",
)

consumer_lag_seconds = Gauge(
    "analytics_consumer_lag_seconds",
    "Approximate consumer lag in seconds based on event timestamp",
    labelnames=("stream",),
)

flush_duration_seconds = Histogram(
    "analytics_flush_duration_seconds",
    "Time spent flushing a batch to ClickHouse",
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0),
)
