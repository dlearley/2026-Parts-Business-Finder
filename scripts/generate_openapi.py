#!/usr/bin/env python3
import json
from pathlib import Path


def main() -> int:
    """Minimal OpenAPI generator scaffold.

    Replace this stub with code that loads the real API contract from the
    application code or a source-of-truth spec.
    """

    spec = {
        "openapi": "3.0.3",
        "info": {
            "title": "Parts Business Finder API",
            "version": "0.0.0",
            "description": "Generated OpenAPI spec (placeholder).",
        },
        "paths": {},
        "components": {"schemas": {}},
    }

    out = Path("docs/api/openapi.yaml")
    out.parent.mkdir(parents=True, exist_ok=True)

    # Keep YAML external dependency-free by writing JSON; many tools accept it.
    # If YAML is required, add PyYAML and emit real YAML.
    out.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
