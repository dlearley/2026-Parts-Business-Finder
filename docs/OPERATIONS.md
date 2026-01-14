# Operations Runbook

## Architecture overview

This repository uses a **Next.js (App Router)** application with a shared observability foundation:

- **Structured logging**: `/lib/logger/*`
- **Error classification & responses**: `/lib/errors/*`
- **Metrics (Prometheus)**: `/lib/monitoring/metrics.ts` + `/app/api/metrics/route.ts`
- **Health probes**: `/app/api/health/*`
- **Error tracking (Sentry)**: `/lib/monitoring/sentry.ts`
- **Tracing (OpenTelemetry)**: `/lib/monitoring/tracing.ts`

## Deployment procedures

1. Set environment variables (minimum):
   - `APP_VERSION`
   - `SENTRY_DSN` (recommended)
   - `OTEL_ENABLED=true` (optional)
2. Build and start:
   - `npm run build`
   - `npm run start`

## Scaling guidelines

- Prefer horizontal scaling.
- Keep logs structured and bounded (avoid logging payloads).
- Route `/api/metrics` access to internal networks only.

## Backup & recovery

- Stateless app by default.
- Backups depend on configured external dependencies (database/cache).

## Disaster recovery

- Verify `GET /api/health/ready` and `GET /api/health`.
- Roll back to last known good release.

## Maintenance procedures

- Rotate and retain logs per your platform policies.
- Review alert thresholds quarterly.
