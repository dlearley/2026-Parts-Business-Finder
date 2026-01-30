# Operations Runbooks

## Overview

This directory contains operational runbooks for the Parts Business Finder platform. All runbooks are tested and validated by the operations team.

## Runbook Index

### Deployment
| Runbook | Description | Last Tested |
|---------|-------------|-------------|
| [Standard Deployment](deployment-standard.md) | Normal production deployment | TBD |
| [Emergency Hotfix](deployment-hotfix.md) | Expedited deployment for critical fixes | TBD |
| [Rollback Procedures](rollback.md) | Revert to previous version | TBD |
| [Database Migration](database-migration.md) | Schema changes with zero downtime | TBD |

### Disaster Recovery
| Runbook | Description | Last Tested |
|---------|-------------|-------------|
| [Database Recovery](database-recovery.md) | Restore from backup | TBD |
| [Region Failover](region-failover.md) | Switch to secondary region | TBD |
| [Service Recovery](service-recovery.md) | Restart failed services | TBD |

### Incident Response
| Runbook | Description | Last Tested |
|---------|-------------|-------------|
| [Incident Response](incident-response.md) | General incident handling | TBD |
| [Security Incident](security-incident.md) | Security breach response | TBD |
| [Incident Communication](incident-communication.md) | Stakeholder communication | TBD |

### Operations
| Runbook | Description | Last Tested |
|---------|-------------|-------------|
| [Scaling Procedures](scaling.md) | Manual and automatic scaling | TBD |
| [Backup Procedures](backup-procedures.md) | Backup and verification | TBD |
| [Configuration Management](configuration.md) | Environment configs and secrets | TBD |
| [On-Call Schedule](on-call-schedule.md) | On-call rotation and handoff | TBD |

## Runbook Standards

### Format
Each runbook follows a standard format:
1. **Overview**: Purpose and when to use
2. **Prerequisites**: Required access and tools
3. **Procedure**: Step-by-step instructions
4. **Verification**: How to confirm success
5. **Rollback**: How to undo if needed
6. **Troubleshooting**: Common issues and solutions

### Review Cycle
- All runbooks reviewed quarterly
- Updated after every incident that uses them
- Tested during monthly DR drills

### Access Requirements
- All operations team members have read access
- Edit access requires peer review
- Changes tracked in version control

## Emergency Contacts

| Role | Name | Phone | Slack |
|------|------|-------|-------|
| On-Call Primary | See PagerDuty | - | @oncall |
| On-Call Secondary | See PagerDuty | - | @oncall-secondary |
| Engineering Lead | [TBD] | [TBD] | @eng-lead |
| Engineering Manager | [TBD] | [TBD] | @eng-manager |
| VP Engineering | [TBD] | [TBD] | @vp-eng |

## Quick Reference

### Critical Commands

```bash
# Check deployment status
./scripts/deployment/status.sh production

# Rollback deployment
./scripts/deployment/rollback.sh production

# Manual failover to secondary region
./scripts/disaster-recovery/failover.sh us-west-2

# Check database status
./scripts/database/health-check.sh production

# View recent logs
kubectl logs -f deployment/parts-api -n production --tail=100
```

### Important URLs

| Resource | URL |
|----------|-----|
| Grafana | https://grafana.parts-finder.internal |
| Prometheus | https://prometheus.parts-finder.internal |
| Kibana | https://kibana.parts-finder.internal |
| PagerDuty | https://pagerduty.com/parts-finder |
| AWS Console | https://console.aws.amazon.com |

### Slack Channels

| Channel | Purpose |
|---------|---------|
| #alerts-critical | Critical alerts |
| #alerts-warning | Warning alerts |
| #incidents | Active incident coordination |
| #deployments | Deployment notifications |
| #ops-team | Operations team discussions |
