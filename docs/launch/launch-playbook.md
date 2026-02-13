# Launch Playbook

**Platform:** 2026-Parts-Business-Finder  
**Version:** 2.0.0  
**Last Updated:** 2026-01-XX

---

## Table of Contents

1. [Overview](#overview)
2. [Pre-Launch Checklist](#pre-launch-checklist)
3. [Launch Timeline](#launch-timeline)
4. [Deployment Procedures](#deployment-procedures)
5. [Rollback Procedures](#rollback-procedures)
6. [Communication Templates](#communication-templates)
7. [Post-Launch Procedures](#post-launch-procedures)
8. [Emergency Contacts](#emergency-contacts)

---

## Overview

This playbook provides a comprehensive guide for executing the production launch of the 2026-Parts-Business-Finder platform.

### Launch Phases

```
┌─────────────────────────────────────────────────────────────────┐
│  PHASE 14: PRODUCTION LAUNCH                                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  14.1  Pre-Launch Validation    [final-readiness-checklist.md]  │
│        ├── 14.1.1 100-Point Checklist                          │
│        ├── 14.1.2 Smoke Test Execution                         │
│        └── 14.1.3 Final Load Testing                           │
│                                                                  │
│  14.2  Launch Preparation       [launch-timeline.md]            │
│        ├── 14.2.1 Launch Timeline                              │
│        ├── 14.2.2 Communication Plan                           │
│        └── 14.2.3 Rollback Plan                                │
│                                                                  │
│  14.3  Go-Live Execution        [deployment-execution.md]       │
│        ├── 14.3.1 Production Deployment                        │
│        └── 14.3.2 Launch Validation                            │
│                                                                  │
│  14.4  Post-Launch Monitoring   [launch-support-schedule.md]    │
│        ├── 14.4.1 Launch Monitoring Dashboard                  │
│        ├── 14.4.2 Launch Week Support                          │
│        └── 14.4.3 Issue Triage                                 │
│                                                                  │
│  14.5  Post-Launch Activities   [launch-retrospective.md]       │
│        ├── 14.5.1 Launch Retrospective                         │
│        ├── 14.5.2 Success Metrics Review                       │
│        └── 14.5.3 Knowledge Capture                            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Pre-Launch Checklist

### 100-Point Readiness Checklist

**Document:** `launch/final-readiness-checklist.md`

#### Infrastructure (20 points)

```bash
# Quick verification commands
kubectl get pods -n parts-finder
kubectl get svc -n parts-finder
kubectl top nodes
kubectl top pods -n parts-finder
```

| Check | Command | Expected Result |
|-------|---------|-----------------|
| All pods running | `kubectl get pods -n parts-finder` | All Running |
| Services healthy | `kubectl get svc -n parts-finder` | All ClusterIP/LoadBalancer |
| Auto-scaling active | `kubectl get hpa -n parts-finder` | All Targets < Current |
| SSL valid | `openssl s_client -connect api.parts-finder.com:443` | Verify certificate |
| DNS working | `dig api.parts-finder.com` | Resolves correctly |

#### Application (20 points)

```bash
# Health checks
curl -sf https://api.parts-finder.com/health
curl -sf https://api.parts-finder.com/version
```

#### Security (15 points)

```bash
# Security scan
./scripts/security-scan.sh

# Verify WAF
aws wafv2 get-web-acl --name parts-finder --scope REGIONAL
```

#### Performance (15 points)

```bash
# Quick load test
k6 run --duration 1m tests/load/smoke-test.js
```

#### Operations (15 points)

```bash
# Verify on-call schedule
./scripts/verify-oncall.sh

# Test alerting
./scripts/test-alert.sh
```

#### Business (15 points)

- [ ] Stakeholders briefed
- [ ] Support team trained
- [ ] Marketing materials ready
- [ ] FAQ complete

### Scoring

- **95-100 points:** ✅ GO for launch
- **85-94 points:** ⚠️ GO with conditions
- **< 85 points:** ❌ NO-GO, address issues

---

## Launch Timeline

### T-Minus Schedule

#### T-7 Days

- [ ] Final code freeze
- [ ] Create release branch
- [ ] Draft release notes
- [ ] Brief support team

#### T-3 Days

- [ ] Final security scan
- [ ] Complete performance testing
- [ ] Test rollback plan
- [ ] Confirm communication plan

#### T-1 Day

- [ ] Pre-launch meeting
- [ ] Final readiness review
- [ ] Go/No-Go decision
- [ ] Setup war room

#### Launch Day (T-0)

| Time | Activity | Owner | Command/Action |
|------|----------|-------|----------------|
| T-2h | System checks | SRE | `./scripts/health-check.sh` |
| T-1h | Team position | Launch Lead | Bridge line open |
| T-30m | DB migration | DBA | `kubectl exec ... npm run db:migrate` |
| T-15m | Smoke tests | QA | `./scripts/smoke-tests.sh` |
| T-0 | Deploy | DevOps | `./scripts/deploy.sh` |
| T+15m | Validation | QA | `./scripts/validate.sh` |
| T+4h | Monitoring | SRE | Dashboards + alerts |

---

## Deployment Procedures

### Option 1: Blue-Green Deployment (Recommended)

```bash
#!/bin/bash
# deploy-blue-green.sh

NEW_IMAGE="parts-finder-api:v2.0.0"
ENVIRONMENT="green"

echo "🚀 Blue-Green Deployment"

# Deploy to green
kubectl set image deployment/parts-finder-api-$ENVIRONMENT \
  api=$NEW_IMAGE -n parts-finder

# Wait for rollout
kubectl rollout status deployment/parts-finder-api-$ENVIRONMENT \
  -n parts-finder --timeout=300s

# Run smoke tests
./scripts/smoke-tests.sh --environment $ENVIRONMENT

# Switch traffic
kubectl patch svc parts-finder-api -n parts-finder \
  --type merge \
  -p "{\"spec\":{\"selector\":{\"environment\":\"$ENVIRONMENT\"}}}"

# Verify
curl -sf https://api.parts-finder.com/health
echo "✅ Deployment complete"
```

### Option 2: Canary Deployment

```bash
#!/bin/bash
# deploy-canary.sh

NEW_IMAGE="parts-finder-api:v2.0.0"
INITIAL_TRAFFIC=10

# Deploy canary
kubectl apply -f k8s/canary-deployment.yaml
kubectl set image deployment/parts-finder-api-canary \
  api=$NEW_IMAGE -n parts-finder

# Configure traffic split
kubectl apply -f k8s/canary-virtualservice.yaml

# Monitor for 10 minutes
sleep 600

# Promote if healthy
kubectl apply -f k8s/production-traffic.yaml
kubectl scale deployment parts-finder-api-stable --replicas=0 -n parts-finder
```

### Option 3: Rolling Update

```bash
#!/bin/bash
# deploy-rolling.sh

NEW_IMAGE="parts-finder-api:v2.0.0"

# Update image
kubectl set image deployment/parts-finder-api \
  api=$NEW_IMAGE -n parts-finder --record

# Monitor rollout
kubectl rollout status deployment/parts-finder-api \
  -n parts-finder --timeout=600s

# Verify
./scripts/validate-deployment.sh
```

---

## Rollback Procedures

### Quick Rollback (< 2 min)

**Use when:** Issue detected immediately after deployment

```bash
#!/bin/bash
# rollback.sh

echo "🚨 Initiating Rollback..."

# Blue-Green: Switch back
kubectl patch svc parts-finder-api -n parts-finder \
  --type merge \
  -p '{"spec":{"selector":{"environment":"blue"}}}'

# OR Kubernetes rollback
kubectl rollout undo deployment/parts-finder-api -n parts-finder

# Verify
sleep 30
./scripts/validate-deployment.sh

echo "✅ Rollback complete"
```

### Database Rollback

**⚠️ WARNING:** Destructive operation

```bash
#!/bin/bash
# rollback-database.sh

SNAPSHOT_ID="pre-deployment-$(date +%Y%m%d)"

# Restore from snapshot
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier parts-finder-prod-rollback \
  --db-snapshot-identifier $SNAPSHOT_ID

# Update application
kubectl set env deployment/parts-finder-api \
  DATABASE_HOST=new-endpoint -n parts-finder
```

---

## Communication Templates

### Internal Pre-Launch

```
Subject: Launch Tomorrow - Parts-Finder Go-Live

Team,

Launch scheduled for tomorrow at 02:00 UTC.

Go/No-Go: ✅ GO
Launch Window: 02:00 - 06:00 UTC
War Room: [Link]

Confirm your availability.
```

### Status Page Update

```bash
# Launch in Progress
curl -X POST https://api.statuspage.io/v2/pages/$PAGE_ID/incidents \
  -H "Authorization: OAuth $API_KEY" \
  -d '{
    "incident": {
      "name": "Launch in Progress",
      "status": "in_progress",
      "message": "Deploying new platform version. Brief interruption possible."
    }
  }'
```

### Launch Success

```
Subject: ✅ Launch Complete - Parts-Finder is Live!

Team,

Parts-Finder has been successfully launched!

Launch: 02:00 UTC
Complete: 06:00 UTC
Status: All systems operational ✅

Thank you all!
```

---

## Post-Launch Procedures

### Immediate (First 15 minutes)

```bash
# Run validation
./scripts/post-deploy-validation.sh

# Monitor error rates
./scripts/monitor-error-rate.sh --duration 900

# Check all pods
kubectl get pods -n parts-finder
```

### Short-term (First 4 hours)

```bash
# Continuous monitoring
./scripts/continuous-monitoring.sh --duration 14400

# Check customer feedback
./scripts/check-customer-feedback.sh

# Monitor performance trends
./scripts/monitor-performance.sh
```

### Day 1 Validation

- [ ] 99.9% uptime achieved
- [ ] All batch jobs completed
- [ ] No P1/P2 incidents
- [ ] Customer feedback positive
- [ ] Metrics within SLA

---

## Emergency Contacts

| Role | Name | Phone | Slack |
|------|------|-------|-------|
| Launch Lead | | | |
| Tech Lead | | | |
| SRE Lead | | | |
| On-Call Engineer | | | |
| Executive Sponsor | | | |

### Escalation Path

```
On-Call Engineer (15 min)
  ↓
Engineering Lead (30 min)
  ↓
SRE Lead + Launch Lead (60 min)
  ↓
VP Engineering (90 min)
```

---

## Quick Reference

### Essential Commands

```bash
# Health check
curl -sf https://api.parts-finder.com/health

# Get pods
kubectl get pods -n parts-finder

# Check logs
kubectl logs -f deployment/parts-finder-api -n parts-finder

# Rollback
kubectl rollout undo deployment/parts-finder-api -n parts-finder

# Scale up
kubectl scale deployment parts-finder-api --replicas=10 -n parts-finder
```

### Key URLs

| Resource | URL |
|----------|-----|
| API Health | https://api.parts-finder.com/health |
| API Version | https://api.parts-finder.com/version |
| Monitoring | https://grafana.parts-finder.com |
| Logs | https://kibana.parts-finder.com |
| Status Page | https://status.parts-finder.com |

---

## Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-XX | | Initial release |

**Next Review:** 2026-04-XX

**Owner:** Launch Lead
