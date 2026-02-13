# Post-Launch Operations Guide

**Platform:** 2026-Parts-Business-Finder  
**Version:** 2.0.0  
**Last Updated:** 2026-01-XX

---

## Table of Contents

1. [Overview](#overview)
2. [Normal Operations](#normal-operations)
3. [Monitoring Guidelines](#monitoring-guidelines)
4. [Escalation Procedures](#escalation-procedures)
5. [Maintenance Windows](#maintenance-windows)
6. [Continuous Improvement](#continuous-improvement)

---

## Overview

This guide covers the ongoing operations of the 2026-Parts-Business-Finder platform after the successful launch. It provides procedures for day-to-day operations, monitoring, maintenance, and continuous improvement.

---

## Normal Operations

### Daily Operations Checklist

#### Morning (09:00 UTC)

- [ ] Review overnight alerts
- [ ] Check error rates (last 24h)
- [ ] Review performance metrics
- [ ] Check disk space usage
- [ ] Verify backup completion
- [ ] Review security events

```bash
#!/bin/bash
# morning-check.sh

echo "🔍 Morning Operations Check"
echo "==========================="
echo "Timestamp: $(date)"
echo ""

# Check overnight alerts
echo "1. Overnight Alerts..."
curl -s "https://alertmanager/api/v1/alerts" | jq '.data | length'

# Error rate (24h)
echo ""
echo "2. 24h Error Rate..."
curl -s "https://prometheus/api/v1/query?query=sum(rate(http_requests_total{status=~'5..'}[24h]))" | jq -r '.data.result[0].value[1]'

# Disk usage
echo ""
echo "3. Disk Usage..."
kubectl top nodes

# Backup status
echo ""
echo "4. Backup Status..."
aws rds describe-db-snapshots \
  --db-snapshot-identifier "daily-$(date -d 'yesterday' +%Y%m%d)" \
  --query 'DBSnapshots[0].Status'

echo ""
echo "==========================="
echo "Check complete"
```

#### Afternoon (15:00 UTC)

- [ ] Review morning trends
- [ ] Check customer tickets
- [ ] Review capacity metrics
- [ ] Check cost trends

#### Evening (21:00 UTC)

- [ ] Handoff to next shift
- [ ] Document any issues
- [ ] Update incident log

---

### Weekly Operations

#### Monday: Week Start

- [ ] Review previous week metrics
- [ ] Plan upcoming changes
- [ ] Update on-call schedule
- [ ] Review pending maintenance

#### Wednesday: Mid-Week Review

- [ ] Performance trend analysis
- [ ] Capacity planning review
- [ ] Cost analysis
- [ ] Security review

#### Friday: Week Wrap-up

- [ ] Week summary report
- [ ] Document lessons learned
- [ ] Plan weekend coverage
- [ ] Update runbooks

```bash
#!/bin/bash
# weekly-report.sh

echo "📊 Weekly Operations Report"
echo "==========================="
echo "Week: $(date +%Y-W%U)"
echo ""

# Uptime
echo "Uptime:"
curl -s "https://prometheus/api/v1/query?query=avg_over_time(up[7d])" | jq -r '.data.result[0].value[1]'

# Error rate
echo ""
echo "Error Rate (7d):"
curl -s "https://prometheus/api/v1/query?query=sum(rate(http_requests_total{status=~'5..'}[7d]))" | jq -r '.data.result[0].value[1]'

# Top 5 errors
echo ""
echo "Top 5 Errors:"
curl -s "https://prometheus/api/v1/query?query=topk(5,sum by (status)(rate(http_requests_total[7d])))" | jq -r '.data.result[] | "\(.metric.status): \(.value[1])"'

# Incidents
echo ""
echo "Incidents This Week:"
# Query incident management system

echo ""
echo "==========================="
```

---

### Monthly Operations

- [ ] Capacity planning review
- [ ] Cost optimization analysis
- [ ] Security audit
- [ ] Performance review
- [ ] SLA compliance review
- [ ] Disaster recovery test
- [ ] Documentation update

---

## Monitoring Guidelines

### Key Metrics Dashboard

**Grafana Dashboard:** https://grafana.parts-finder.com/d/operations

#### Real-Time Metrics (1 min refresh)

| Metric | Alert Threshold | Action |
|--------|-----------------|--------|
| Error Rate | > 0.1% | Investigate |
| P95 Latency | > 200ms | Investigate |
| CPU Usage | > 70% | Scale up |
| Memory Usage | > 80% | Scale up |
| Disk Usage | > 80% | Clean up/Expand |

#### Trending Metrics (Daily)

| Metric | Baseline | Trend Analysis |
|--------|----------|----------------|
| Daily Active Users | 500 | Growth rate |
| Orders per Day | 400 | Conversion rate |
| API Requests | 100K/day | Traffic patterns |
| Cost per Day | $500 | Cost efficiency |

---

### Alert Response

#### P1 - Critical (Page Immediately)

| Condition | First Response | Resolution Target |
|-----------|----------------|-------------------|
| Service Down | 5 min | 1 hour |
| Data Loss | 5 min | 1 hour |
| Security Breach | 5 min | 1 hour |

#### P2 - High (Respond within 30 min)

| Condition | First Response | Resolution Target |
|-----------|----------------|-------------------|
| Degraded Performance | 30 min | 4 hours |
| Feature Broken | 30 min | 4 hours |
| Elevated Errors | 30 min | 4 hours |

#### P3 - Medium (Respond within 4 hours)

| Condition | First Response | Resolution Target |
|-----------|----------------|-------------------|
| Minor Feature Issue | 4 hours | 24 hours |
| Cosmetic Problems | 4 hours | 24 hours |

#### P4 - Low (Next Business Day)

| Condition | First Response | Resolution Target |
|-----------|----------------|-------------------|
| Enhancement Request | Next day | Next sprint |
| Documentation | Next day | Next sprint |

---

### Alert Runbooks

#### High Error Rate

```bash
#!/bin/bash
# runbook-high-error-rate.sh

echo "🔴 RUNBOOK: High Error Rate"
echo "============================"

# 1. Identify top errors
echo "1. Top 5 error endpoints..."
curl -s "https://prometheus/api/v1/query?query=topk(5,sum by (path)(rate(http_requests_total{status=~'5..'}[5m])))" | jq -r '.data.result[] | "\(.metric.path): \(.value[1])"'

# 2. Check recent deployments
echo ""
echo "2. Recent deployments..."
kubectl rollout history deployment/parts-finder-api -n parts-finder

# 3. Check pod status
echo ""
echo "3. Pod status..."
kubectl get pods -n parts-finder

# 4. Check logs
echo ""
echo "4. Recent errors..."
kubectl logs -n parts-finder deployment/parts-finder-api --since=10m | grep ERROR | tail -20

echo ""
echo "============================"
echo "Consider rollback if errors persist"
```

#### High Latency

```bash
#!/bin/bash
# runbook-high-latency.sh

echo "🔴 RUNBOOK: High Latency"
echo "========================"

# 1. Identify slow endpoints
echo "1. Slowest endpoints (P95)..."
curl -s "https://prometheus/api/v1/query?query=topk(5,histogram_quantile(0.95,sum by (path,le)(rate(http_request_duration_seconds_bucket[5m]))))" | jq -r '.data.result[] | "\(.metric.path): \(.value[1])s"'

# 2. Check database performance
echo ""
echo "2. Database query performance..."
kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./db').query('SELECT pid, now() - query_start AS duration, query FROM pg_stat_activity WHERE state = \\'active\\' ORDER BY duration DESC LIMIT 5').then(r => console.table(r.rows))"

# 3. Check cache hit rate
echo ""
echo "3. Cache performance..."
curl -s "https://prometheus/api/v1/query?query=rate(redis_keyspace_hits_total[5m])/(rate(redis_keyspace_hits_total[5m])+rate(redis_keyspace_misses_total[5m]))" | jq -r '.data.result[0].value[1]'

echo ""
echo "========================"
```

---

## Escalation Procedures

### Standard Escalation

```
Level 1: On-Call Engineer
  - First response to all alerts
  - Initial triage and diagnosis
  - Execution of standard runbooks
  
Level 2: Engineering Lead + SRE Lead
  - Complex issues beyond L1
  - Resource coordination
  - Customer communication
  
Level 3: Launch Lead + Product Manager
  - Business impact assessment
  - Strategic decisions
  - External communication
  
Level 4: VP Engineering + Executive Sponsor
  - Major incidents
  - Strategic decisions
  - Board/customer communication
```

### Escalation Triggers

| Scenario | Escalation Level | Time to Escalate |
|----------|------------------|------------------|
| P1 unresolved | L2 | 15 minutes |
| P2 unresolved | L2 | 30 minutes |
| Customer impact > 10% | L3 | 30 minutes |
| Revenue impact | L3 | 1 hour |
| Media attention | L4 | Immediate |

---

## Maintenance Windows

### Scheduled Maintenance

#### Weekly Maintenance Window

- **Day:** Tuesday
- **Time:** 03:00 - 05:00 UTC (Low traffic)
- **Duration:** 2 hours max
- **Notification:** 48 hours in advance

#### Monthly Maintenance Window

- **Day:** First Sunday
- **Time:** 02:00 - 06:00 UTC
- **Duration:** 4 hours max
- **Notification:** 1 week in advance

### Maintenance Procedures

#### Pre-Maintenance

- [ ] Maintenance request approved
- [ ] Customer notification sent
- [ ] Status page updated
- [ ] On-call team briefed
- [ ] Rollback plan ready

#### During Maintenance

- [ ] Execute change
- [ ] Monitor metrics
- [ ] Validate functionality
- [ ] Document changes

#### Post-Maintenance

- [ ] Verify all systems operational
- [ ] Update status page
- [ ] Send completion notice
- [ ] Update documentation

```bash
#!/bin/bash
# maintenance-template.sh

MAINTENANCE_TYPE="Database Upgrade"
START_TIME="2026-02-01T03:00:00Z"
END_TIME="2026-02-01T05:00:00Z"

echo "🔧 Maintenance: $MAINTENANCE_TYPE"
echo "Start: $START_TIME"
echo "End: $END_TIME"
echo ""

# Update status page
curl -X POST https://api.statuspage.io/v2/pages/$PAGE_ID/incidents \
  -H "Authorization: OAuth $API_KEY" \
  -d "incident[name]=$MAINTENANCE_TYPE" \
  -d "incident[scheduled_for]=$START_TIME" \
  -d "incident[scheduled_until]=$END_TIME" \
  -d "incident[status]=scheduled"

echo "Status page updated"

# Execute maintenance
# [Maintenance steps here]

# Complete
curl -X PATCH https://api.statuspage.io/v2/pages/$PAGE_ID/incidents/$INCIDENT_ID \
  -H "Authorization: OAuth $API_KEY" \
  -d "incident[status]=completed"

echo "Maintenance complete"
```

---

## Continuous Improvement

### Monthly Operational Review

**Attendees:** Engineering Lead, SRE Lead, Product Manager  
**Duration:** 1 hour  
**Frequency:** Monthly

#### Agenda

1. **Metrics Review** (15 min)
   - SLA compliance
   - Performance trends
   - Cost analysis

2. **Incident Review** (15 min)
   - Incidents since last review
   - MTTR trends
   - Action items

3. **Process Review** (15 min)
   - Runbook effectiveness
   - Alert accuracy
   - Tool gaps

4. **Improvement Planning** (15 min)
   - Prioritize improvements
   - Assign owners
   - Set timelines

---

### Improvement Backlog

| Improvement | Priority | Effort | Owner | Target Date |
|-------------|----------|--------|-------|-------------|
| | | | | |
| | | | | |

---

### Runbook Maintenance

**Review Schedule:**
- Monthly: Review all runbooks for accuracy
- After each incident: Update affected runbooks
- Quarterly: Full runbook audit

**Update Process:**
1. Identify needed update
2. Make changes in staging
3. Test updated runbook
4. Deploy to production
5. Notify team of changes

---

## Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-XX | | Initial release |

**Next Review:** 2026-04-XX

**Owner:** SRE Lead

---

## Quick Reference

### Essential URLs

| Resource | URL |
|----------|-----|
| Grafana | https://grafana.parts-finder.com |
| Kibana | https://kibana.parts-finder.com |
| AlertManager | https://alertmanager.parts-finder.com |
| Status Page | https://status.parts-finder.com |
| Runbooks | https://wiki.parts-finder.com/runbooks |

### Emergency Commands

```bash
# Scale application
kubectl scale deployment parts-finder-api --replicas=10 -n parts-finder

# Rollback deployment
kubectl rollout undo deployment/parts-finder-api -n parts-finder

# Restart pods
kubectl rollout restart deployment/parts-finder-api -n parts-finder

# Check logs
kubectl logs -f deployment/parts-finder-api -n parts-finder

# Port forward for debugging
kubectl port-forward deployment/parts-finder-api 8080:3000 -n parts-finder
```
