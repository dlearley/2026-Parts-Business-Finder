#!/usr/bin/env python3
import argparse
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional


@dataclass
class Column:
    name: str
    data_type: str
    is_nullable: bool


@dataclass
class Table:
    name: str
    columns: List[Column]


def generate_placeholder(dsn: str) -> str:
    return (
        "# Database schema (generated)\n\n"
        "This is a placeholder generator output.\n\n"
        f"DSN used: `{dsn}`\n\n"
        "## Tables\n\n"
        "(No schema extracted — connect this tool to your database to extract information_schema.)\n"
    )


def main(argv: Optional[List[str]] = None) -> int:
    p = argparse.ArgumentParser(description="Generate database documentation")
    p.add_argument("--dsn", required=True, help="Database DSN, e.g. $DATABASE_URL")
    args = p.parse_args(argv)

    out_md = Path("docs/database/schema.generated.md")
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text(generate_placeholder(args.dsn) + "\n", encoding="utf-8")

    erd_dir = Path("docs/database/erd")
    erd_dir.mkdir(parents=True, exist_ok=True)
    dot = erd_dir / "generated" / "schema.dot"
    dot.parent.mkdir(parents=True, exist_ok=True)
    dot.write_text(
        "digraph schema {\n  rankdir=LR;\n  // Placeholder ERD\n  Database [shape=box];\n}\n",
        encoding="utf-8",
    )

    print(f"Wrote {out_md}")
    print(f"Wrote {dot}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
