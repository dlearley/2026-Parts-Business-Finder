# Parts Business Finder — Operations & Documentation

This repository contains the documentation scaffolding, runbooks, and automation scripts for Parts Business Finder.

## Docs
- Start here: `docs/index.md`

## Automation scripts
- Generate OpenAPI: `python3 scripts/generate_openapi.py`
- Generate DB docs: `python3 scripts/generate_db_docs.py --dsn "$DATABASE_URL"`
- Link checker: `python3 scripts/link_check.py`
- Docs freshness: `python3 scripts/docs_freshness_check.py`
- Runbook tracker: `python3 scripts/runbook_tracker.py docs/runbooks/.../some-runbook.md --status success`

## Notes
The application code is not present in this repository yet; many docs are written as target-state templates.
