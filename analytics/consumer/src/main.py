from __future__ import annotations

import logging
import os
import socket
import threading
import time
from datetime import datetime, timezone
from typing import Any

from prometheus_client import start_http_server
from pythonjsonlogger import jsonlogger

from .clickhouse_writer import ClickHouseWriter
from .metrics import (
    consumer_lag_seconds,
    events_consumed_total,
    events_inserted_total,
    flush_duration_seconds,
    insert_failures_total,
)
from .redis_stream_consumer import (
    RedisStreamsConsumer,
    compute_lag_seconds,
    parse_event_from_fields,
    sleep_backoff,
    stable_event_id,
)
from .settings import load_settings_from_env


def _logger(level: str) -> logging.Logger:
    logger = logging.getLogger("analytics-consumer")
    if logger.handlers:
        return logger

    handler = logging.StreamHandler()
    formatter = jsonlogger.JsonFormatter(
        "%((asctime)s) %((levelname)s) %((message)s)",
        rename_fields={"levelname": "level", "asctime": "ts"},
    )
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    logger.setLevel(level)
    return logger


def main() -> None:
    settings = load_settings_from_env()
    logger = _logger(settings.log_level)

    start_http_server(settings.metrics_port)
    logger.info("metrics_server_started", extra={"port": settings.metrics_port})

    consumer_id = os.getenv("HOSTNAME") or socket.gethostname() or "consumer-1"
    redis_consumer = RedisStreamsConsumer(
        redis_url=settings.redis_url,
        streams=settings.streams,
        group=settings.consumer_group,
        consumer=consumer_id,
    )

    writer = ClickHouseWriter(
        host=settings.clickhouse_host,
        port=settings.clickhouse_port,
        database=settings.clickhouse_database,
        username=settings.clickhouse_user,
        password=settings.clickhouse_password,
    )

    batch: list[dict[str, Any]] = []
    batch_ids_by_stream: dict[str, list[str]] = {s: [] for s in settings.streams}
    dedupe_window: dict[str, float] = {}
    dedupe_ttl_s = 15 * 60

    last_flush = time.monotonic()

    def dedupe_cleanup_loop() -> None:
        while True:
            now = time.time()
            cutoff = now - dedupe_ttl_s
            for k, v in list(dedupe_window.items()):
                if v < cutoff:
                    dedupe_window.pop(k, None)
            time.sleep(30)

    threading.Thread(target=dedupe_cleanup_loop, daemon=True).start()

    attempt = 0
    while True:
        try:
            messages = redis_consumer.read(
                count=min(settings.batch_size, 2000),
                block_ms=min(settings.flush_interval_ms, 1000),
            )

            for msg in messages:
                events_consumed_total.labels(stream=msg.stream).inc()

                event = parse_event_from_fields(msg.fields)
                event["_stream"] = msg.stream
                event.setdefault("event_type", "unknown")

                if "timestamp" not in event:
                    event["timestamp"] = datetime.now(tz=timezone.utc).isoformat()

                lag = compute_lag_seconds(event)
                if lag is not None:
                    consumer_lag_seconds.labels(stream=msg.stream).set(lag)

                event_id = stable_event_id(event, fallback=f"{msg.stream}:{msg.message_id}")
                now_s = time.time()
                if event_id in dedupe_window:
                    redis_consumer.ack(stream=msg.stream, message_ids=[msg.message_id])
                    continue
                dedupe_window[event_id] = now_s

                batch.append(event)
                batch_ids_by_stream[msg.stream].append(msg.message_id)

            should_flush = (
                len(batch) >= settings.batch_size
                or (time.monotonic() - last_flush)
                >= (settings.flush_interval_ms / 1000.0)
            )

            if not should_flush:
                continue

            if not batch:
                last_flush = time.monotonic()
                continue

            with flush_duration_seconds.time():
                writer.insert_events_raw(batch)

            events_inserted_total.labels(table="events_raw").inc(len(batch))

            for stream, ids in batch_ids_by_stream.items():
                redis_consumer.ack(stream=stream, message_ids=ids)

            logger.info(
                "flushed",
                extra={
                    "batch_size": len(batch),
                    "streams": list(batch_ids_by_stream.keys()),
                },
            )

            batch = []
            batch_ids_by_stream = {s: [] for s in settings.streams}
            last_flush = time.monotonic()
            attempt = 0

        except Exception as e:
            insert_failures_total.inc()
            logger.error("consumer_error", extra={"error": str(e)})
            attempt += 1
            sleep_backoff(attempt)


if __name__ == "__main__":
    main()
