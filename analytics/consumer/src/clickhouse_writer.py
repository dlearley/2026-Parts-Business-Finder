from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

import clickhouse_connect


class ClickHouseWriter:
    def __init__(
        self,
        *,
        host: str,
        port: int,
        database: str,
        username: str,
        password: str,
    ) -> None:
        self._client = clickhouse_connect.get_client(
            host=host,
            port=port,
            username=username,
            password=password,
            database=database,
        )

    def insert_events_raw(self, events: list[dict[str, Any]]) -> None:
        if not events:
            return

        rows = []
        for e in events:
            event_type = str(e.get("event_type") or "unknown")
            user_id = e.get("user_id")
            session_id = e.get("session_id")

            ts = e.get("timestamp")
            dt = None
            if isinstance(ts, str):
                try:
                    if ts.endswith("Z"):
                        ts = ts[:-1] + "+00:00"
                    dt = datetime.fromisoformat(ts)
                except ValueError:
                    dt = None
            if dt is None:
                dt = datetime.now(tz=timezone.utc)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            dt = dt.astimezone(timezone.utc)

            rows.append(
                {
                    "event_type": event_type,
                    "user_id": user_id,
                    "session_id": session_id,
                    "data": json.dumps(e, separators=(",", ":"), ensure_ascii=False),
                    "timestamp": dt.replace(tzinfo=None),
                }
            )

        self._client.insert(
            "events_raw",
            rows,
            database=self._client.database,
            column_names=["event_type", "user_id", "session_id", "data", "timestamp"],
        )
