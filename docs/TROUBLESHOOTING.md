# Troubleshooting Guide

## Common issues

### High error rate

- Check recent deploys.
- Look at `/api/metrics`:
  - `http_error_total`
- Use the `x-request-id` from user reports/error responses to find correlated logs.

### Slow responses

- Inspect `http_request_duration_seconds` histograms.
- Validate downstream dependencies using `/api/health`.

### Readiness failing

- Check `DATABASE_URL` and `REDIS_URL` configuration.
- Validate network connectivity from the runtime environment.

### Sentry not receiving events

- Ensure `SENTRY_DSN` is set.
- Confirm source maps are uploaded (platform-specific).

## Debug endpoint

- `GET /api/debug?mode=echo`
- `GET /api/debug?mode=config`
- `GET /api/debug?mode=incidents`

> Disable debug endpoints in production by setting `DEBUG_MODE=false` and relying on `NODE_ENV=production`.
