# 14.1A-I – API Endpoint Verification Checklist

## Document control

| Field | Value |
|---|---|
| Version | 0.1 |
| Date | YYYY-MM-DD |
| Environment | Production-equivalent (name/ID) |
| Base URL(s) |  |
| Owner |  |
| Reviewers |  |

## Scope

This checklist validates:

- endpoint availability and correctness
- authentication/authorization
- rate limiting and throttling
- gateway routing and versioning
- latency/error-rate vs SLA targets

**SLA/SLO targets (fill in):**

| Metric | Target |
|---|---:|
| Availability | 99.9%+ |
| P95 latency | < 200 ms |
| Error rate | < ___% |

## Inventory source

Provide one:

- OpenAPI/Swagger spec location: ___
- API gateway exported routes: ___
- Postman collection: ___

## Health checks

| Service | Endpoint | Expected | Observed | Pass/Fail | Evidence |
|---|---|---|---|---:|---|
| API gateway | `GET /health` | 200 + dependencies OK |  |  |  |
| Service A |  |  |  |  |  |

## Authentication & authorization validation

Checklist:

- [ ] Unauthenticated requests are rejected where required (401)
- [ ] Invalid/expired tokens rejected (401)
- [ ] Insufficient role/permission rejected (403)
- [ ] Tenant boundary tests (no cross-tenant access)
- [ ] Admin-only operations restricted

Evidence:

- 

## Rate limiting / throttling

Checklist:

- [ ] Per-IP or per-token rate limits configured
- [ ] Burst handling behaves as expected
- [ ] Response codes/headers documented (429 + retry-after)
- [ ] Limits are observable (metrics + logs)

Results:

| Scenario | Expected | Observed | Pass/Fail | Evidence |
|---|---|---|---:|---|
| Burst 2x limit | 429 after threshold; no cascading failures |  |  |  |

## API gateway routing

Checklist:

- [ ] Routes map to intended upstream services
- [ ] Canary/blue-green routing rules present (if applicable)
- [ ] TLS termination and mTLS (if applicable) validated
- [ ] WAF rules validated (if applicable)

## API versioning

Checklist:

- [ ] Versioning strategy documented (path, header, or host)
- [ ] Deprecation policy documented
- [ ] Backwards compatibility tested for prior version (if exists)

## Endpoint checklist

Populate one row per endpoint.

| Service | Method | Path | Auth (None/JWT/mTLS/etc.) | Expected status | Correctness | P50 ms | P95 ms | Error % | Pass/Fail | Evidence |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---|
|  |  |  |  |  |  |  |  |  |  |  |

## API documentation completeness

Checklist:

- [ ] All endpoints documented (request/response schemas)
- [ ] Auth requirements documented
- [ ] Error codes and examples documented
- [ ] Rate limit behavior documented
- [ ] SDK/client usage examples provided (if applicable)

## Open issues / risks

| ID | Severity | Description | Owner | ETA |
|---|---:|---|---|---|
|  |  |  |  |  |
