from __future__ import annotations

from pydantic import BaseModel


class Settings(BaseModel):
    redis_url: str = "redis://localhost:6379/0"
    clickhouse_host: str = "localhost"
    clickhouse_port: int = 8123
    clickhouse_database: str = "analytics"
    clickhouse_user: str = "analytics"
    clickhouse_password: str = "analytics"

    streams: list[str] = [
        "search-events",
        "browse-events",
        "order-events",
        "inventory-events",
        "user-events",
        "vendor-events",
        "review-events",
        "recommendation-events",
    ]
    consumer_group: str = "analytics-consumer"
    batch_size: int = 1000
    flush_interval_ms: int = 1000

    metrics_port: int = 9108
    log_level: str = "INFO"


def load_settings_from_env() -> Settings:
    import os

    streams_env = os.getenv("STREAMS")
    streams = None
    if streams_env:
        streams = [s.strip() for s in streams_env.split(",") if s.strip()]

    return Settings(
        redis_url=os.getenv("REDIS_URL", "redis://localhost:6379/0"),
        clickhouse_host=os.getenv("CLICKHOUSE_HOST", "localhost"),
        clickhouse_port=int(os.getenv("CLICKHOUSE_PORT", "8123")),
        clickhouse_database=os.getenv("CLICKHOUSE_DATABASE", "analytics"),
        clickhouse_user=os.getenv("CLICKHOUSE_USER", "analytics"),
        clickhouse_password=os.getenv("CLICKHOUSE_PASSWORD", "analytics"),
        streams=streams or Settings().streams,
        consumer_group=os.getenv("CONSUMER_GROUP", "analytics-consumer"),
        batch_size=int(os.getenv("BATCH_SIZE", "1000")),
        flush_interval_ms=int(os.getenv("FLUSH_INTERVAL_MS", "1000")),
        metrics_port=int(os.getenv("METRICS_PORT", "9108")),
        log_level=os.getenv("LOG_LEVEL", "INFO"),
    )
