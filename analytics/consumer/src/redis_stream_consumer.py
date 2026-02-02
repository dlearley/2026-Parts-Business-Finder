from __future__ import annotations

import json
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import redis


@dataclass(frozen=True)
class StreamMessage:
    stream: str
    message_id: str
    fields: dict[str, str]


class RedisStreamsConsumer:
    def __init__(
        self,
        *,
        redis_url: str,
        streams: list[str],
        group: str,
        consumer: str,
        create_groups: bool = True,
    ) -> None:
        self._client = redis.Redis.from_url(redis_url, decode_responses=True)
        self._streams = streams
        self._group = group
        self._consumer = consumer

        if create_groups:
            self._ensure_consumer_groups()

    def _ensure_consumer_groups(self) -> None:
        for stream in self._streams:
            try:
                self._client.xgroup_create(stream, self._group, id="0", mkstream=True)
            except redis.exceptions.ResponseError as e:
                if "BUSYGROUP" in str(e):
                    continue
                raise

    def read(self, *, count: int, block_ms: int) -> list[StreamMessage]:
        streams = {s: ">" for s in self._streams}
        result = self._client.xreadgroup(
            groupname=self._group,
            consumername=self._consumer,
            streams=streams,
            count=count,
            block=block_ms,
        )

        messages: list[StreamMessage] = []
        for stream_name, stream_messages in result:
            for message_id, fields in stream_messages:
                messages.append(
                    StreamMessage(
                        stream=stream_name,
                        message_id=message_id,
                        fields={k: v for k, v in fields.items()},
                    )
                )
        return messages

    def ack(self, *, stream: str, message_ids: list[str]) -> None:
        if not message_ids:
            return
        self._client.xack(stream, self._group, *message_ids)


def parse_event_from_fields(fields: dict[str, str]) -> dict[str, Any]:
    if "json" in fields:
        payload = json.loads(fields["json"])
        if not isinstance(payload, dict):
            raise ValueError("json field must decode to an object")
        return payload

    if "event" in fields:
        payload = json.loads(fields["event"])
        if not isinstance(payload, dict):
            raise ValueError("event field must decode to an object")
        return payload

    payload: dict[str, Any] = {}
    for k, v in fields.items():
        if k in ("filters", "item_ids", "data"):
            try:
                payload[k] = json.loads(v)
                continue
            except Exception:
                payload[k] = v
                continue

        payload[k] = v

    return payload


def parse_timestamp(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return datetime.fromtimestamp(float(value), tz=timezone.utc)
    if isinstance(value, str):
        try:
            if value.endswith("Z"):
                value = value[:-1] + "+00:00"
            dt = datetime.fromisoformat(value)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc)
        except ValueError:
            return None
    return None


def compute_lag_seconds(event: dict[str, Any]) -> float | None:
    ts = parse_timestamp(event.get("timestamp"))
    if ts is None:
        return None
    now = datetime.now(tz=timezone.utc)
    return max(0.0, (now - ts).total_seconds())


def stable_event_id(event: dict[str, Any], fallback: str) -> str:
    for key in ("event_id", "id"):
        value = event.get(key)
        if isinstance(value, str) and value:
            return value
    return fallback


def sleep_backoff(attempt: int) -> None:
    delay = min(30.0, (2**attempt) * 0.25)
    time.sleep(delay)
