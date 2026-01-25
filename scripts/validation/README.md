# Validation helper scripts

These scripts are optional helpers to collect basic availability/latency signals for Phase 14.1A-I.

They are intentionally lightweight and stack-agnostic.

## HTTP probe

1. Create an endpoints file (see `endpoints.example.txt`).
2. Export environment variables:

```bash
export BASE_URL="https://api.example.com"
export ENDPOINTS_FILE="./scripts/validation/endpoints.example.txt"
# Optional: auth header value (e.g. "Bearer <token>")
export AUTHORIZATION=""
```

3. Run:

```bash
bash scripts/validation/http_probe.sh > evidence/phase-14/14.1A-I/api/http_probe.csv
```

The output is CSV:

- timestamp
- method
- path
- status_code
- total_time_ms

> If your API needs additional headers (tenant IDs, API keys), extend the script in-place.
