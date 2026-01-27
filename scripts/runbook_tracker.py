#!/usr/bin/env python3
import argparse
import datetime as dt
import json
import os
from pathlib import Path
from typing import Any, Dict, Optional


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def load_events(path: Path):
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def save_events(path: Path, events):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(events, indent=2) + "\n", encoding="utf-8")


def main(argv: Optional[list[str]] = None) -> int:
    p = argparse.ArgumentParser(description="Track runbook executions")
    p.add_argument("runbook", help="Path under docs/, e.g. docs/runbooks/troubleshooting/api-performance-degradation.md")
    p.add_argument("--status", choices=["success", "failure", "partial"], default="success")
    p.add_argument("--duration-sec", type=int, default=None)
    p.add_argument("--notes", default=None)
    p.add_argument("--incident", default=None, help="Incident/ticket reference")

    args = p.parse_args(argv)

    event: Dict[str, Any] = {
        "timestamp": now_iso(),
        "runbook": args.runbook,
        "status": args.status,
        "duration_sec": args.duration_sec,
        "notes": args.notes,
        "incident": args.incident,
        "user": os.environ.get("USER") or os.environ.get("USERNAME") or "unknown",
    }

    out = Path(".runbook-tracker/events.json")
    events = load_events(out)
    events.append(event)
    save_events(out, events)

    print("Recorded runbook execution:")
    print(json.dumps(event, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
