# Deployment Strategy & Automation

## Overview

This document describes the deployment architecture, CI/CD pipeline, and zero-downtime deployment procedures for the Parts Business Finder platform.

## Deployment Architecture

### Blue-Green Deployment

```
                    ┌─────────────────────────────────────────┐
                    │           Load Balancer                 │
                    │    (Traffic Router / ALB)               │
                    └────────────┬───────────────────────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                  │
              ▼                  │                  ▼
    ┌─────────────────┐          │        ┌─────────────────┐
    │   Blue Env      │          │        │   Green Env     │
    │   (Active)      │◀─────────┘        │   (Standby)     │
    │                 │                   │                 │
    │  ┌───────────┐  │                   │  ┌───────────┐  │
    │  │    API    │  │                   │  │    API    │  │
    │  └───────────┘  │                   │  └───────────┘  │
    │  ┌───────────┐  │                   │  ┌───────────┐  │
    │  │  Workers  │  │                   │  │  Workers  │  │
    │  └───────────┘  │                   │  └───────────┘  │
    └─────────────────┘                   └─────────────────┘
              │                                     │
              └──────────────┬──────────────────────┘
                             │
                    ┌────────▼────────┐
                    │    Database     │
                    │  (Shared)       │
                    └─────────────────┘
```

### Canary Deployment Flow

```
Stage 1: 5% Traffic   → Monitor 5 min  → If OK, proceed
Stage 2: 25% Traffic  → Monitor 10 min → If OK, proceed
Stage 3: 50% Traffic  → Monitor 15 min → If OK, proceed
Stage 4: 100% Traffic → Deployment complete

At any stage: Error rate > 1% → Automatic rollback to previous version
```

## CI/CD Pipeline

### Pipeline Stages

```
┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
│  Build  │──▶│  Test   │──▶│ Security│──▶│  Stage  │──▶│ Deploy  │
│         │   │         │   │  Scan   │   │         │   │         │
└─────────┘   └─────────┘   └─────────┘   └─────────┘   └─────────┘
     │             │              │             │             │
     ▼             ▼              ▼             ▼             ▼
 • Compile    • Unit Tests   • SAST       • Staging    • Blue-Green
 • Lint       • Integration  • DAST         Deploy    • Canary
 • Build      • E2E Tests    • Dependency • Smoke     • Traffic
   Docker                      Scan         Tests       Shift
```

### Stage Details

#### 1. Build Stage
- Code compilation and linting
- Docker image build
- Push to container registry
- Version tagging

#### 2. Test Stage
- Unit tests (coverage > 80%)
- Integration tests
- End-to-end tests
- Performance regression tests

#### 3. Security Scan Stage
- Static Application Security Testing (SAST)
- Dynamic Application Security Testing (DAST)
- Dependency vulnerability scanning
- Container image scanning

#### 4. Staging Stage
- Deploy to staging environment
- Run smoke tests
- Performance validation
- Manual QA approval (optional)

#### 5. Deploy Stage
- Blue-green or canary deployment
- Health check validation
- Traffic shifting
- Automatic rollback on failure

## Deployment Checklist

### Pre-Deployment

| Step | Description | Automated |
|------|-------------|-----------|
| 1 | All tests passing | ✅ |
| 2 | Security scan clean | ✅ |
| 3 | Database migrations tested | ✅ |
| 4 | Configuration validated | ✅ |
| 5 | Secrets verified | ✅ |
| 6 | Monitoring alerts configured | ✅ |
| 7 | Rollback plan ready | ✅ |

### During Deployment

| Step | Description | Automated |
|------|-------------|-----------|
| 1 | Deploy to inactive environment | ✅ |
| 2 | Run health checks | ✅ |
| 3 | Execute smoke tests | ✅ |
| 4 | Shift traffic (canary) | ✅ |
| 5 | Monitor error rates | ✅ |
| 6 | Complete traffic shift | ✅ |

### Post-Deployment

| Step | Description | Automated |
|------|-------------|-----------|
| 1 | Verify all services healthy | ✅ |
| 2 | Confirm metrics normal | ⬜ |
| 3 | Test critical user paths | ⬜ |
| 4 | Update deployment log | ✅ |
| 5 | Notify team of completion | ✅ |

## Zero-Downtime Requirements

### Load Balancer Configuration
```yaml
health_check:
  path: /health
  interval: 10s
  timeout: 5s
  healthy_threshold: 2
  unhealthy_threshold: 3

connection_draining:
  enabled: true
  timeout: 30s
```

### Graceful Shutdown
```yaml
# Kubernetes pod configuration
terminationGracePeriodSeconds: 60

lifecycle:
  preStop:
    exec:
      command:
        - /bin/sh
        - -c
        - sleep 10 && /app/graceful-shutdown.sh
```

### Database Connection Handling
- Connection pooling with PgBouncer
- Graceful connection drain on shutdown
- Retry logic for transient failures

### Session Persistence
- JWT tokens (stateless authentication)
- Redis session store with replication
- Session affinity during deployment

## Database Migration Strategy

### Zero-Downtime Migration Rules

1. **Additive Changes Only**: Add columns, tables, indexes
2. **No Breaking Changes**: Never remove columns used by current version
3. **Backward Compatible**: Both old and new code must work with schema
4. **Multi-Phase Migrations**: Complex changes split across deployments

### Migration Process

```
Phase 1 (Deploy N):
  - Add new column (nullable)
  - Deploy code that writes to both old and new columns

Phase 2 (Deploy N+1):
  - Backfill data to new column
  - Deploy code that reads from new column

Phase 3 (Deploy N+2):
  - Remove old column
  - Clean up dual-write code
```

### Rollback Considerations
- All migrations must be reversible
- Down migrations tested before deployment
- Database snapshot before major migrations

## Deployment Windows

### Standard Deployment
- **Schedule**: Weekdays, 10:00-16:00 local time
- **Blackout**: Fridays after 14:00, weekends
- **Duration**: 15-30 minutes
- **Approval**: Automated (all tests pass)

### Emergency Hotfix
- **Schedule**: Any time (24/7)
- **Duration**: 10-15 minutes
- **Approval**: On-call engineer + manager
- **Requirements**: Minimal testing, high-priority fix only

### Maintenance Window
- **Schedule**: Sunday 02:00-06:00 UTC
- **Duration**: Up to 4 hours
- **Use Cases**: Major migrations, infrastructure changes
- **Communication**: 48-hour advance notice

## Feature Flags

### Implementation
```yaml
# Feature flag configuration
features:
  new_search_algorithm:
    enabled: false
    rollout_percentage: 0
    allowed_users: []
    
  enhanced_filters:
    enabled: true
    rollout_percentage: 100
    
  beta_checkout:
    enabled: true
    rollout_percentage: 25
    allowed_users:
      - beta-testers
```

### Flag Lifecycle
1. **Create**: Add flag with default off
2. **Gradual Rollout**: Increase percentage over time
3. **Full Rollout**: Enable for 100%
4. **Cleanup**: Remove flag after stable period

## Rollback Procedures

### Automatic Rollback Triggers
- Error rate > 1% for 2 minutes
- P99 latency > 5 seconds for 2 minutes
- Health check failures > 50%
- Critical alert triggered

### Manual Rollback
```bash
# One-click rollback via script
./scripts/deployment/rollback.sh production

# Or via kubectl
kubectl rollout undo deployment/parts-api -n production
```

### Rollback Verification
1. Previous version deployed
2. Traffic shifted back
3. Health checks passing
4. Error rates normalized
5. Team notified

## Deployment Commands

### Deploy to Production
```bash
# Full deployment with canary
./scripts/deployment/deploy.sh production --canary

# Quick deployment (skip canary)
./scripts/deployment/deploy.sh production --quick

# Deploy specific version
./scripts/deployment/deploy.sh production --version v1.2.3
```

### Check Deployment Status
```bash
./scripts/deployment/status.sh production
```

### Rollback
```bash
./scripts/deployment/rollback.sh production
```

## Appendix

### Service Startup Order
1. Database (PostgreSQL)
2. Cache (Redis)
3. Message Queue (RabbitMQ)
4. API Service
5. Worker Services
6. Frontend CDN

### Health Check Endpoints
| Service | Endpoint | Expected Response |
|---------|----------|-------------------|
| API | /health | 200 OK |
| API | /ready | 200 OK |
| Workers | /health | 200 OK |

### Environment Variables
See [Configuration Guide](../runbooks/configuration.md) for environment-specific settings.
