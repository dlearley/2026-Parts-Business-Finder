# Database schema

This section should be generated from the live database schema when available.

Generate:
```bash
python3 scripts/generate_db_docs.py --dsn "$DATABASE_URL"
```

Outputs:
- `docs/database/schema.generated.md`
- `docs/database/erd/generated/schema.dot` (and optional SVG/PNG)
