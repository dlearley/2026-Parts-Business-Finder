# Phase 13.4: CI/CD Pipeline, Testing & Deployment Strategy

This document describes the comprehensive CI/CD infrastructure, testing strategy, and deployment methodologies for the Parts Business Finder platform.

## Table of Contents

1. [CI/CD Pipeline](#cicd-pipeline)
2. [Testing Strategy](#testing-strategy)
3. [Infrastructure as Code](#infrastructure-as-code)
4. [Deployment Strategies](#deployment-strategies)
5. [Environment Management](#environment-management)
6. [Release Management](#release-management)
7. [Database Migrations](#database-migrations)
8. [Monitoring & Rollback](#monitoring--rollback)
9. [Quick Start](#quick-start)
10. [Troubleshooting](#troubleshooting)

---

## CI/CD Pipeline

### Pipeline Architecture

The CI/CD pipeline uses GitHub Actions and is triggered on:
- Push to `main`, `develop`, and feature branches
- Pull requests targeting `main` or `develop`
- Manual workflow dispatch for rollbacks

### Pipeline Stages

#### Stage 1: CI Pipeline (`.github/workflows/ci.yml`)

**Lint & Format Check**
- ESLint for code quality
- Prettier for code formatting
- TypeScript strict type checking
- Coverage: All source files

**Unit Tests**
- Jest test runner
- Coverage thresholds: 80% statements, 80% lines, 75% branches, 80% functions
- Parallel execution with test database
- Codecov integration

**Integration Tests**
- Real database and Redis connections
- API endpoint testing
- Transaction rollback after tests
- Test data cleanup

**Security Scan**
- npm audit for vulnerabilities
- Snyk for dependency scanning
- CodeQL for static analysis
- Docker image scanning (Trivy)

**Build**
- TypeScript compilation
- Docker image build
- Artifact packaging

**Performance Tests**
- k6 load testing (on PRs only)
- Latency and error rate thresholds

#### Stage 2: CD Pipeline (`.github/workflows/cd.yml`)

**Staging Deployment**
- Triggered on push to `develop` branch
- Docker image push to ECR
- Helm deployment to EKS staging cluster
- E2E tests on staging
- Slack notifications

**Canary Deployment**
- Triggered on version tags (e.g., `v1.2.3`)
- 5% → 25% → 50% → 100% traffic ramp-up
- Automated metrics monitoring
- Auto-rollback on threshold violations
- 5-minute stabilization at each stage

**Full Production Deployment**
- Triggered after successful canary
- 100% traffic rollout
- 15-minute post-deployment monitoring
- Auto-rollback on critical errors
- GitHub release creation

**Manual Rollback**
- Triggered via workflow dispatch
- Instant rollback to previous version
- Slack notification

### Running the Pipeline Locally

```bash
# Run CI checks locally
npm run ci

# Run individual checks
npm run lint
npm run test:unit
npm run test:integration
npm run test:e2e
npm run typecheck
```

---

## Testing Strategy

### Testing Pyramid

```
         E2E Tests (10%)
        ↙             ↖
    Integration Tests (30%)
    ↙                     ↖
Unit Tests (60%)
```

### Unit Tests (60%)

**Location:** `tests/unit/`

**Purpose:** Test individual functions and methods in isolation.

**Tools:** Jest, ts-jest

**Example:**
```typescript
// tests/unit/services/dealService.test.ts
describe('DealService', () => {
  it('should create deal with valid input', async () => {
    const result = await dealService.createDeal(dealData);
    expect(result.id).toBeDefined();
  });
});
```

**Run:**
```bash
npm run test:unit
npm run test:unit -- --watch
npm run test:unit -- --coverage
```

### Integration Tests (30%)

**Location:** `tests/integration/`

**Purpose:** Test multiple modules working together with real infrastructure.

**Tools:** Jest, supertest, real PostgreSQL and Redis

**Configuration:** `jest.integration.config.js`

**Run:**
```bash
npm run test:integration
```

### End-to-End Tests (10%)

**Location:** `tests/e2e/`

**Purpose:** Test complete user workflows from UI to database.

**Tools:** Playwright

**Configuration:** `playwright.config.ts`

**Example:**
```typescript
test('should create a new deal', async ({ page }) => {
  await page.goto('/crm');
  await page.click('button:has-text("Create Deal")');
  await page.fill('[name="title"]', 'Test Deal');
  await page.click('button[type="submit"]');
  await expect(page.locator('text=Test Deal')).toBeVisible();
});
```

**Run:**
```bash
npm run test:e2e
npx playwright test --ui
npx playwright show-report
```

### Performance Tests

**Location:** `tests/performance/`

**Purpose:** Test system under load.

**Tools:** k6

**Scenarios:**
- Load test: 100 concurrent users, P95 latency <500ms
- Stress test: Ramp to failure point
- Spike test: 100→500 users in 30 seconds

**Run:**
```bash
npm run test:performance
k6 run tests/performance/load-test.js --out json=results.json
```

### Security Tests

**Integrated in CI/CD:**
- npm audit
- Snyk scanning
- CodeQL analysis
- Trivy image scanning

**Run locally:**
```bash
npm audit
snyk test
docker scan parts-finder-api:latest
```

### Coverage Requirements

| Metric Type | Threshold |
|------------|-----------|
| Statements | >80% |
| Branches | >75% |
| Functions | >80% |
| Lines | >80% |
| Critical Business Logic | >95% |

**Generate coverage report:**
```bash
npm run test:coverage
open coverage/lcov-report/index.html
```

---

## Infrastructure as Code (IaC)

### Terraform Configuration

**Location:** `terraform/`

**Providers:**
- AWS (resources)
- Kubernetes (K8s configuration)
- Helm (Helm chart deployment)

**Modules:**
- `modules/vpc` - VPC, subnets, security groups
- `modules/eks` - Kubernetes cluster
- `modules/rds` - PostgreSQL database
- `modules/elasticache` - Redis cache
- `modules/alb` - Application Load Balancer
- `modules/cloudfront` - CDN
- `modules/s3` - File storage
- `modules/ecr` - Docker registry
- `modules/cloudwatch-alarms` - Monitoring alerts
- `modules/route53` - DNS

**Usage:**
```bash
# Initialize Terraform
npm run tf:init

# Plan changes
npm run tf:plan

# Apply changes
npm run tf:apply

# Destroy infrastructure
npm run tf:destroy

# Apply to specific environment
cd terraform && terraform apply -var="environment=production"
```

### Docker Containerization

**Dockerfile:** Multi-stage build with optimizations

**Build and run:**
```bash
# Build image
npm run docker:build

# Run locally
npm run docker:run

# Tag for ECR
docker tag parts-finder-api:latest <ecr-repo-url>:latest

# Push to ECR
docker push <ecr-repo-url>:latest
```

### Kubernetes Deployment

**Helm Chart:** `helm-chart/`

**Components:**
- Deployment with HPA (auto-scaling)
- Service (ClusterIP)
- Ingress (with TLS)
- ConfigMap
- Secrets
- ServiceMonitor (Prometheus)
- PersistentVolumeClaim (logs)

**Deploy to Kubernetes:**
```bash
# Install Helm chart
helm install parts-finder-api ./helm-chart

# Upgrade deployment
helm upgrade parts-finder-api ./helm-chart \
  --set image.tag=v1.2.3 \
  --set replicaCount=4

# Uninstall
helm uninstall parts-finder-api

# Deploy to specific namespace
helm install parts-finder-api ./helm-chart \
  --namespace production \
  --create-namespace \
  --values helm-chart/values-production.yaml
```

---

## Deployment Strategies

### Blue-Green Deployment

**Overview:** Two identical production environments (Blue & Green)

**Process:**
1. Deploy new version to Green
2. Run health checks on Green
3. Switch traffic to Green (atomic)
4. Monitor for 5 minutes
5. If errors: Switch back to Blue
6. If successful: Keep Green, retire Blue

**Advantages:**
- Zero-downtime deployment
- Instant rollback
- Full testing in production

**Helm command:**
```bash
helm upgrade parts-finder-api ./helm-chart \
  --set canary.enabled=false \
  --reuse-values
```

### Canary Deployment

**Overview:** Gradual traffic rollout (5% → 25% → 50% → 100%)

**Process:**
1. Deploy canary (5% traffic)
2. Monitor metrics for 5 minutes
3. If OK: Scale to 25%
4. Monitor for 5 minutes
5. If OK: Scale to 50%
6. Monitor for 5 minutes
7. If OK: Scale to 100%
8. If errors at any point: Rollback

**Monitoring thresholds:**
- Error rate: <5%
- P95 latency: <1000ms
- P99 latency: <2000ms
- CPU: <80%
- Memory: <80%

**Helm command:**
```bash
helm upgrade parts-finder-api ./helm-chart \
  --set canary.enabled=true \
  --set canary.trafficWeight=5 \
  --reuse-values
```

### Rolling Deployment

**Overview:** Incremental replacement of instances

**Process:**
1. Take 1 instance out of load balancer
2. Deploy new version
3. Health check passes: Return to LB
4. Repeat for remaining instances

**Helm command:**
```bash
kubectl rollout status deployment/parts-finder-api -n production
```

### Choosing a Strategy

| Strategy | When to Use | Pros | Cons |
|----------|-------------|------|------|
| Blue-Green | Critical releases, zero-downtime required | Instant rollback, safe | 2x infrastructure cost |
| Canary | Gradual rollout, risk mitigation | Early issue detection | Slower rollout |
| Rolling | Frequent deploys, stateless services | Efficient, simple | Slower rollback |

---

## Environment Management

### Environment Tiers

#### Development
- Local environment (Docker Compose)
- Debug logging enabled
- Minimal security
- Shared test database

**Run locally:**
```bash
docker-compose up
```

#### Staging
- Near-identical to production
- All services deployed
- Real database snapshot (anonymized)
- Full monitoring
- Auto-deploy on `develop` branch

**Deploy to staging:**
```bash
# CI/CD auto-deploys on develop branch push
# Or manually:
helm upgrade parts-finder-api ./helm-chart \
  --namespace staging \
  --values helm-chart/values-staging.yaml
```

#### Production
- High availability setup
- Automated backups
- Strict security
- Full observability
- Canary deployment

**Deploy to production:**
```bash
# Tag and push release
git tag -a v1.2.3 -m "Release 1.2.3"
git push origin v1.2.3

# CI/CD triggers canary deployment automatically
```

### Environment Parity Checklist

- ✅ Same application version
- ✅ Same infrastructure configuration
- ✅ Same data schema (synchronized)
- ✅ Same environment variables (secrets managed)
- ✅ Same monitoring and logging
- ✅ Same backup/DR setup
- ✅ Same network configuration
- ✅ Same SSL/TLS configuration

---

## Release Management

### Semantic Versioning

Format: `MAJOR.MINOR.PATCH`

- **MAJOR**: Breaking changes (e.g., `1.2.3` → `2.0.0`)
- **MINOR**: New features, backward compatible (e.g., `1.2.3` → `1.3.0`)
- **PATCH**: Bug fixes, no feature changes (e.g., `1.2.3` → `1.2.4`)

### Release Process

#### 1. Prepare Release Branch
```bash
# Create release branch
git checkout -b release/1.2.3 develop

# Update version in package.json
npm version 1.2.3

# Update CHANGELOG.md
# Add release notes

# Commit
git add package.json CHANGELOG.md
git commit -m "chore: release 1.2.3"
```

#### 2. Build Release Artifacts
```bash
# Run full test suite
npm run ci

# Create Git tag
git tag -a v1.2.3 -m "Release 1.2.3"

# Push
git push origin release/1.2.3
git push origin v1.2.3
```

#### 3. Deploy to Staging
```bash
# CI/CD automatically deploys to staging
# Verify deployment
kubectl get pods -n staging -l app=parts-finder-api
```

#### 4. Run E2E Tests on Staging
```bash
npm run test:e2e -- --env=staging
npm run test:performance -- --env=staging
```

#### 5. Production Deployment (Canary)
```bash
# CI/CD triggers canary deployment automatically
# Monitor canary progress in GitHub Actions
```

#### 6. Post-Release
```bash
# Merge release branch to main
git checkout main
git merge release/1.2.3
git push origin main

# Merge release branch to develop
git checkout develop
git merge release/1.2.3
git push origin develop

# Delete release branch
git branch -d release/1.2.3
git push origin --delete release/1.2.3
```

### Release Cadence

| Release Type | Frequency |
|--------------|-----------|
| Hotfixes | As needed (critical bugs) |
| Patch releases | Every 2 weeks |
| Minor releases | Every 4 weeks |
| Major releases | Every 12 weeks |

### Deprecation Policy

- Announce 2 versions/6 months in advance
- Provide migration guide
- Support old version for 12 months minimum
- Clear error messages with upgrade path

---

## Database Migrations

### Migration Strategy

#### Pre-deployment Migrations
Run before code deployment:
- Add new columns (with defaults)
- Create new indexes
- Create new tables

#### Code Deployment
Deploy application that handles old and new schema:
- Dual-write pattern (write to both old and new)
- Read from new, fallback to old

#### Post-deployment Migrations
Run after 2-3 releases:
- Remove old columns
- Drop old indexes
- Update constraints
- Data cleanup

### Migration Tools

**Recommended:** Prisma migrations
**Alternative:** Knex.js, Flyway

### Example Migration

```sql
-- 001_add_deal_status_new.sql (Pre-deployment)
ALTER TABLE deals ADD COLUMN status_new VARCHAR(50);
ALTER TABLE deals ALTER COLUMN status_new SET DEFAULT 'open';
UPDATE deals SET status_new = stage;

-- 002_migrate_deal_status.sql (Pre-deployment)
-- Dual-write in application code
-- Application writes to both status and status_new

-- 003_remove_old_deal_status.sql (Post-deployment, after 2-3 releases)
ALTER TABLE deals DROP COLUMN stage;
ALTER TABLE deals RENAME COLUMN status_new TO status;
```

### Running Migrations

```bash
# Run migrations
npm run db:migrate

# Run test migrations
npm run db:migrate:test

# Rollback migrations
npm run db:migrate:rollback
```

---

## Monitoring & Rollback

### Deployment Monitoring

**Monitoring Script:** `scripts/monitor-deployment.sh`

**Metrics monitored:**
- Deployment status (replicas ready)
- Pod health
- Error rate (<1%)
- P95 latency (<500ms)
- CPU usage (<80%)
- Memory usage (<80%)

**Run monitoring:**
```bash
./scripts/monitor-deployment.sh production 900 1 500 80 80
```

### Canary Monitoring

**Monitoring Script:** `scripts/monitor-canary.sh`

**Compares canary vs stable:**
- Error rate
- P95 latency
- P99 latency
- Latency degradation (>20% warning)

**Run canary monitoring:**
```bash
./scripts/monitor-canary.sh production 5 1000 2000 300
```

### Auto-Rollback Triggers

- Error rate spike >5% above baseline
- API latency P95 >3x baseline
- Service availability <99%
- Database query failures >1%
- Health check failures >25% of instances
- Memory usage >90%
- Deployment timeout (>10 minutes)

### Manual Rollback

**Via GitHub Actions:**
1. Go to Actions tab
2. Select "CD Pipeline"
3. Click "Run workflow"
4. Select "rollback-production" workflow
5. Click "Run workflow"

**Via kubectl:**
```bash
# Rollback to previous revision
kubectl rollout undo deployment/parts-finder-api -n production

# Rollback to specific revision
kubectl rollout undo deployment/parts-finder-api -n production --to-revision=3

# Watch rollback
kubectl rollout status deployment/parts-finder-api -n production
```

**Via Helm:**
```bash
# Rollback to previous release
helm rollback parts-finder-api -n production

# Rollback to specific revision
helm rollback parts-finder-api -n production 3

# View rollback history
helm history parts-finder-api -n production
```

**Rollback Time:** <2 minutes

---

## Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start services with Docker Compose
docker-compose up -d

# Run in development mode
npm run dev

# Run tests
npm run test
npm run lint
npm run typecheck

# Build for production
npm run build
```

### CI/CD Local Testing

```bash
# Run full CI pipeline locally
npm run ci

# Run individual stages
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:performance
```

### Deploy to Staging

```bash
# Push to develop branch
git checkout develop
git merge feature/my-feature
git push origin develop

# CI/CD will auto-deploy to staging
# Monitor in GitHub Actions
```

### Deploy to Production

```bash
# Ensure all tests pass on main
git checkout main
git pull origin main

# Create release
git tag -a v1.2.3 -m "Release 1.2.3"
git push origin v1.2.3

# CI/CD will run canary deployment
# Monitor canary progress
```

---

## Troubleshooting

### CI/CD Pipeline Fails

**Lint errors:**
```bash
# Run linter locally
npm run lint
npm run lint:fix
```

**Type errors:**
```bash
# Run type checker
npm run typecheck
```

**Test failures:**
```bash
# Run tests locally
npm run test:unit -- --verbose
npm run test:integration -- --verbose

# Generate coverage report
npm run test:coverage
```

### Deployment Fails

**Check pod status:**
```bash
kubectl get pods -n production
kubectl describe pod <pod-name> -n production
kubectl logs <pod-name> -n production
```

**Check deployment status:**
```bash
kubectl rollout status deployment/parts-finder-api -n production
kubectl get deployment parts-finder-api -n production -o yaml
```

**Check service status:**
```bash
kubectl get svc -n production
kubectl describe svc parts-finder-api -n production
```

**Check ingress status:**
```bash
kubectl get ingress -n production
kubectl describe ingress parts-finder-api -n production
```

### Rollback Required

**Rollback production:**
```bash
# Via Helm
helm rollback parts-finder-api -n production

# Via kubectl
kubectl rollout undo deployment/parts-finder-api -n production

# Verify rollback
kubectl get pods -n production
```

### Performance Issues

**Check metrics:**
```bash
# Check resource usage
kubectl top pods -n production
kubectl top nodes

# Check Prometheus metrics
kubectl port-forward -n monitoring svc/prometheus-server 9090:80
# Open http://localhost:9090

# Check logs
kubectl logs -f deployment/parts-finder-api -n production
```

### Database Issues

**Check database status:**
```bash
# Connect to database
kubectl exec -it -n production <postgres-pod> -- psql -U partsfinder

# Check migrations
npm run db:migrate

# Rollback migrations
npm run db:migrate:rollback
```

---

## Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Jest Documentation](https://jestjs.io/)
- [Playwright Documentation](https://playwright.dev/)
- [Terraform Documentation](https://www.terraform.io/docs)
- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Helm Documentation](https://helm.sh/docs/)
- [Docker Documentation](https://docs.docker.com/)

---

## Success Metrics

| Metric | Target |
|--------|--------|
| Deployment frequency | Multiple times per day |
| Lead time for changes | <1 hour |
| Mean time to recovery (MTTR) | <15 minutes |
| Change failure rate | <15% |
| Automated test coverage | >85% |
| Pipeline success rate | >95% |
| Deployment success rate | >99% |
| Average build time | <10 minutes |
| Deployment time | <5 minutes (excluding DB migration) |
| Rollback time | <2 minutes |
| Zero unplanned downtime | Yes |
| Zero data loss | Yes |
