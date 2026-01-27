#!/usr/bin/env python3
import datetime as dt
from pathlib import Path


def main() -> int:
    root = Path("docs")
    max_age_days = 180
    now = dt.datetime.now(dt.timezone.utc)

    stale = []
    for p in root.rglob("*.md"):
        if p.name.endswith(".generated.md"):
            continue
        mtime = dt.datetime.fromtimestamp(p.stat().st_mtime, tz=dt.timezone.utc)
        age_days = (now - mtime).days
        if age_days > max_age_days:
            stale.append((age_days, p))

    if stale:
        stale.sort(reverse=True)
        print(f"Stale docs (> {max_age_days} days since modification):")
        for age, p in stale[:50]:
            print(f"- {p} ({age} days)")
        return 2

    print("Docs freshness OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
