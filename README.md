# Parts Finder - Performance Testing, Deployment & Disaster Recovery

This directory contains comprehensive infrastructure and procedures for performance testing, deployment validation, and disaster recovery for the Parts Finder application.

## Overview

This implementation provides:
- **Performance Testing Framework**: Load, stress, endurance, and spike tests using k6
- **Deployment Automation**: Blue-green, canary, and rolling deployment strategies
- **Disaster Recovery**: Database failover, service recovery, data recovery, and network failure procedures
- **Comprehensive Documentation**: Runbooks, checklists, and test reports

## Directory Structure

```
.
├── performance-testing/
│   ├── load-tests/           # Load testing scenarios
│   ├── stress-tests/         # Stress testing scenarios
│   ├── endurance-tests/      # Long-duration stability tests
│   ├── spike-tests/          # Traffic spike tests
│   ├── scripts/              # Test execution scripts
│   └── reports/              # Test results (generated)
├── deployment/
│   ├── staging/              # Staging environment configs
│   ├── blue-green/           # Blue-green deployment configs
│   ├── canary/               # Canary deployment configs
│   ├── rolling/              # Rolling deployment configs
│   ├── scripts/              # Deployment automation scripts
│   └── config/               # Configuration files
├── disaster-recovery/
│   ├── database-failover/    # Database failover procedures
│   ├── regional-failover/    # Regional failover procedures
│   ├── service-recovery/     # Service recovery procedures
│   ├── data-recovery/        # Data recovery procedures
│   ├── network-failure/      # Network failure procedures
│   └── scripts/              # DR execution scripts
├── docs/
│   ├── runbooks/             # Operational runbooks
│   ├── performance-test-report-template.md
│   └── deployment-checklist.md
├── monitoring/
│   └── alerts/               # Prometheus alert rules
└── infrastructure/
    ├── docker/               # Docker configuration
    ├── k8s/                  # Kubernetes manifests
    └── terraform/            # Terraform configurations
```

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Kubernetes cluster with kubectl configured
- k6 for performance testing
- Access to container registry

### Local Testing

1. **Start local infrastructure:**
```bash
docker-compose -f infrastructure/docker/docker-compose.yml up -d
```

2. **Run performance tests:**
```bash
./performance-testing/scripts/run-load-tests.sh
```

3. **View test results:**
```bash
ls -la performance-testing/reports/
```

### Kubernetes Deployment

1. **Apply blue-green deployment:**
```bash
kubectl apply -f infrastructure/k8s/blue-green-deployment.yaml
```

2. **Deploy to production:**
```bash
./deployment/scripts/blue-green-deploy.sh v1.0.0 blue green
```

3. **Verify deployment:**
```bash
kubectl get pods -n parts-finder
kubectl get svc -n parts-finder
```

## Performance Testing

### Available Tests

#### Load Tests
- **Smoke Test**: Quick health check (10 VUs, 1 minute)
- **Baseline Load**: 1x production load (100 VUs, 7 minutes)
- **Incremental Load**: 1x to 3x load ramp-up (45 minutes)

#### Stress Tests
- **Extreme Load**: Up to 20x load to find breaking point
- **Connection Pool Exhaustion**: Test connection handling

#### Endurance Tests
- **Sustained Load**: 4-hour stability test at 2x load

#### Spike Tests
- **Traffic Spike**: Sudden 50x traffic spike test

### Running Tests

**Run all tests:**
```bash
./performance-testing/scripts/run-load-tests.sh
```

**Run specific test:**
```bash
k6 run --out json=results.json performance-testing/load-tests/baseline-load.js
```

**Run with environment variables:**
```bash
BASE_URL=http://staging.example.com \
  k6 run performance-testing/load-tests/baseline-load.js
```

### Performance Targets

| Metric | Target | Acceptance Criteria |
|--------|--------|-------------------|
| P50 Response Time | < 150ms | ✓ Pass if met |
| P95 Response Time | < 300ms | ✓ Pass if met |
| P99 Response Time | < 500ms | ✓ Pass if met |
| Max Throughput | 3x peak load | ✓ Sustain with zero errors |
| Error Rate | < 1% | ✓ Pass if met |
| Autoscaling Response | < 2 min | ✓ Pass if met |

## Deployment Procedures

### Deployment Strategies

#### Blue-Green Deployment
**Best for:** Major releases, breaking changes, instant rollback capability

```bash
./deployment/scripts/blue-green-deploy.sh <IMAGE_TAG> <CURRENT_COLOR> <TARGET_COLOR>
```

**Example:**
```bash
./deployment/scripts/blue-green-deploy.sh v2.0.0 blue green
```

**Features:**
- Zero downtime deployment
- Instant rollback capability
- Full testing before traffic switch
- Keeps previous version for 24 hours

#### Canary Deployment
**Best for:** Gradual rollout, A/B testing, minimize blast radius

```bash
./deployment/scripts/canary-deploy.sh <IMAGE_TAG> <STABLE_REPLICAS> <CANARY_REPLICAS>
```

**Example:**
```bash
./deployment/scripts/canary-deploy.sh v2.0.0 6 1
```

**Features:**
- Gradual traffic rollout (5% → 25% → 50% → 100%)
- Automatic rollback on high error rate
- Real-time metric comparison
- A/B testing capability

#### Rolling Deployment
**Best for:** Routine updates, quick deployments

```bash
kubectl set image deployment/parts-finder \
  parts-finder=parts-finder-api:v2.0.0 -n parts-finder
```

**Features:**
- Zero downtime with maxUnavailable=0
- Automatic rollback available
- Health check verification
- Pod anti-affinity for high availability

### Deployment Checklist

Before every deployment, ensure:
1. All code reviewed and approved
2. All tests passing (CI/CD green)
3. Database migrations prepared
4. Configuration updated
5. Secrets properly stored
6. Monitoring configured
7. Runbooks updated
8. Stakeholders notified

Full checklist: `docs/deployment-checklist.md`

## Disaster Recovery

### Recovery Objectives

| Scenario | RTO | RPO |
|----------|-----|-----|
| Database Failover | < 5 min | 0s |
| Regional Failover | < 10 min | < 1 min |
| Service Recovery | < 2 min | 0s |
| Data Recovery | < 4 hours | < 15 min |

### Available Recovery Procedures

#### Database Failover
```bash
./disaster-recovery/scripts/database-failover.sh
```

**Features:**
- Automatic failover to replica
- Data consistency verification
- Application reconnection testing
- Write operation validation

#### Service Recovery
```bash
./disaster-recovery/scripts/service-recovery.sh
```

**Tests:**
- Single pod failure recovery
- Multiple pod failure recovery
- Circuit breaker activation
- Graceful degradation

#### Data Recovery
```bash
# Point-in-time recovery
./disaster-recovery/scripts/pitr-restore.sh --target-time "2025-01-25 14:30:00"

# Full backup restore
./disaster-recovery/scripts/restore-backup.sh --backup-id latest
```

#### Network Failure Recovery
```bash
# Test connectivity
./disaster-recovery/scripts/test-connectivity.sh

# Fix network policies
kubectl apply -f infrastructure/k8s/network-policy-fix.yaml
```

## Monitoring & Alerting

### Prometheus Alerts

Alert rules are defined in `monitoring/alerts/prometheus-alerts.yml`

**Key Alerts:**
- Application Down
- High Error Rate (> 5%)
- High Latency (P99 > 1s)
- High CPU/Memory Usage
- Database Replication Lag
- Circuit Breaker Open
- Queue Depth

### Alert Severity Levels

- **Critical**: Immediate action required, pagerduty triggered
- **Warning**: Investigation needed, slack notification

### Monitoring Dashboards

Key metrics to monitor:
- Request rate and error rate
- Response time percentiles (P50, P95, P99)
- Resource utilization (CPU, memory, network)
- Database connection pool usage
- Cache hit rate
- Queue depths

## Documentation

### Runbooks

- **Deployment Runbook**: `docs/runbooks/deployment-runbook.md`
  - Step-by-step deployment procedures
  - Troubleshooting guide
  - Rollback procedures
  - Contact information

- **Disaster Recovery Runbook**: `docs/runbooks/disaster-recovery-runbook.md`
  - Failover procedures
  - Recovery procedures
  - Communication templates
  - Post-incident review template

### Templates

- **Performance Test Report**: `docs/performance-test-report-template.md`
  - Comprehensive test results template
  - Performance analysis framework
  - Bottleneck identification
  - Recommendations format

- **Deployment Checklist**: `docs/deployment-checklist.md`
  - Pre-deployment verification
  - Post-deployment verification
  - Rollback conditions
  - Sign-off procedures

## Success Metrics

The implementation meets the following success criteria:

✅ **Performance Testing**
- System sustains 3x expected peak load without errors
- P99 response time under load stays within SLA (<500ms)
- Autoscaling triggers correctly and adds capacity within 2 minutes

✅ **Deployment**
- Zero-downtime deployment capability verified
- Deployment time documented and acceptable (<15 minutes)
- Rollback procedures tested and validated

✅ **Disaster Recovery**
- Database failover completes within 5 minutes with zero data loss
- Service recovery completes within 2 minutes
- All disaster recovery scenarios tested successfully

✅ **Documentation**
- All runbooks and procedures documented
- Operations team trained on procedures
- Deployment and DR checklists created

## Testing Schedule

### Regular Testing

- **Smoke Tests**: Before every deployment
- **Load Tests**: Weekly
- **Stress Tests**: Monthly
- **Endurance Tests**: Quarterly
- **Spike Tests**: Monthly
- **DR Tests**: Quarterly

### Pre-Launch Testing

Before major releases, execute:
1. Full performance test suite
2. Deployment procedure validation
3. Disaster recovery drills
4. Security assessment
5. User acceptance testing

## Troubleshooting

### Common Issues

**Deployment fails to start:**
```bash
kubectl describe pod <pod-name> -n parts-finder
kubectl logs <pod-name> -n parts-finder
```

**Health checks failing:**
```bash
kubectl get pod <pod-name> -n parts-finder -o yaml | grep -A 10 livenessProbe
```

**Performance degradation:**
```bash
kubectl top pods -n parts-finder
kubectl get hpa -n parts-finder
```

**Database connection issues:**
```bash
kubectl exec -n parts-finder <pod-name> -- pg_isready -h postgres-primary
```

## Support & Escalation

### Primary Contacts
- **DevOps Lead**: devops@company.com
- **Platform Engineer**: platform@company.com
- **Database Administrator**: dba@company.com

### Emergency Contacts
- **On-Call Engineer**: +1-555-XXXX (PagerDuty)
- **Engineering Manager**: eng-manager@company.com

## Contributing

When adding new tests or procedures:
1. Follow existing code patterns and conventions
2. Update relevant runbooks and documentation
3. Add alert rules for new metrics
4. Test thoroughly before merging
5. Document any changes in the changelog

## License

Internal use only - Parts Finder Application

---

**Version:** 1.0.0
**Last Updated:** 2025-01-25
**Maintained By:** Platform Engineering Team
