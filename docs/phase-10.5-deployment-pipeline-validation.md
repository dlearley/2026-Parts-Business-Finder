# Phase 10.5 — Deployment Pipeline Validation

This document is the validation runbook + reporting template for end-to-end CI/CD, deployment, rollback, and operational readiness.

## CI/CD architecture (reference)

```mermaid
graph TD
  A[PR / Push / Tag / Manual] --> B[Quality Gates]
  B --> C[Unit + Integration + Smoke]
  C --> D[Build Artifact]
  D --> E[Security Scans]
  E --> F{Deploy?}
  F -->|main| G[Staging Deploy]
  F -->|tag v*| H[Production Deploy]
  G --> I[Post-deploy Smoke]
  H --> J[Post-deploy Smoke]
  I --> K[Rollback Ready]
  J --> K
```

## Implemented workflow overview

Workflows live under `.github/workflows/`:

- `ci.yml`
  - Runs on `pull_request`, `push`, and `workflow_dispatch`.
  - Enforces:
    - Prettier formatting (`npm run format:check`)
    - ESLint (`npm run lint`)
    - TypeScript typecheck (`npm run typecheck`)
    - Jest tests with global coverage thresholds (>= 80% across lines/branches/functions/statements)
    - Dependency review on PRs
    - CodeQL SAST (scheduled + PR/push)

- `docker.yml`
  - Builds a multi-stage Docker image.
  - Uses Buildx + GitHub Actions cache for layers.
  - Runs image vulnerability scanning.
  - Pushes to GHCR on `main` and on tags.

- `deploy-staging.yml` (optional in forks)
  - Triggers on `push` to `main` or manual dispatch.
  - Requires cluster credentials via secrets (see “Required secrets”).
  - Runs pre-deploy checks and then applies Kubernetes manifests.
  - Runs smoke tests against the configured staging URL.

- `deploy-production.yml` (optional in forks)
  - Triggers on version tags `v*`.
  - Uses GitHub “environments” to support approval/holds.

- `rollback.yml`
  - Manual dispatch.
  - Supports rollback via Argo Rollouts (if configured).

## Automated test gate failure scenarios (expected blocking behavior)

| Gate | How to force failure | Expected behavior |
|------|----------------------|------------------|
| Prettier | introduce formatting drift | CI fails at `format:check` stage |
| ESLint | introduce unused var / bad import order | CI fails at `lint` stage |
| Typecheck | introduce TS type error | CI fails at `typecheck` stage |
| Unit/Integration | break an assertion | CI fails at `jest` stage |
| Coverage | reduce covered lines below 80% | CI fails on `coverageThreshold` |
| Dependency review | introduce vulnerable dependency in PR | PR check fails/blocks merge |
| CodeQL | introduce vulnerable pattern | CodeQL alerts + check failure (per configuration) |
| Container scan | add vulnerable package to image | image scan fails/blocks push/deploy |

## Build artifact validation checklist

- [ ] Docker builds successfully from a clean cache
- [ ] Buildx cache is used (`cache-from: type=gha`)
- [ ] Multi-stage build produces a slim runtime image
- [ ] Image is scanned for vulnerabilities
- [ ] Image is pushed to registry and is pullable by staging/prod
- [ ] Image tags include a unique immutable identifier (commit SHA/tag)

## Staging deployment validation (runbook)

### Pre-deployment

- [ ] `npm run predeploy:check`
- [ ] Secrets present in CI environment
- [ ] Configuration syntax valid
- [ ] External dependencies reachable (DB/cache/3rd parties) (environment-specific)

### Deployment

- [ ] Apply manifests/Helm chart
- [ ] Verify readiness probes pass
- [ ] Verify no downtime (load balancer stays healthy)
- [ ] Verify rollout strategy (blue/green or canary) is active

### Post-deployment smoke

- [ ] `/healthz` is `200`
- [ ] `/readyz` is `200`
- [ ] core workflow endpoints respond

## Production deployment validation (runbook)

- [ ] Approval workflow enforced via GitHub environment protection
- [ ] Canary/progressive delivery enabled (Argo Rollouts recommended)
- [ ] Monitoring dashboards open during rollout
- [ ] Alerts configured and routed
- [ ] Post-deploy smoke passes

## Rollback validation

- Automated rollback triggers (examples):
  - sustained 5xx rate > threshold
  - p95 latency > threshold
  - failed readiness/health checks

- Manual rollback steps (Argo Rollouts):
  - `kubectl argo rollouts get rollout <name>`
  - `kubectl argo rollouts undo <name>`
  - verify service health + metrics normalize

## Disaster recovery validation (template)

Record measured values:

- RPO target: <= 1 minute
- RTO target: <= 15 minutes

| Test | Result | Time | Notes |
|------|--------|------|------|
| Backup creation |  |  |  |
| Point-in-time restore |  |  |  |
| Failover |  |  |  |
| Failback |  |  |  |

## Required secrets / variables (for deploy workflows)

- `KUBE_CONFIG` — base64 kubeconfig for the target cluster
- `STAGING_BASE_URL` — base URL to run post-deploy smoke tests (e.g. `https://staging.example.com`)
- `PROD_BASE_URL` — base URL for production smoke tests

## Validation sign-off

| Area | Owner | Status | Notes |
|------|-------|--------|------|
| CI/CD gates |  |  |  |
| Artifact build/push |  |  |  |
| Staging deploy |  |  |  |
| Rollback |  |  |  |
| Monitoring/alerts |  |  |  |
| DR (RTO/RPO) |  |  |  |
| Security review |  |  |  |
