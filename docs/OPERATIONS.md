# Operations Manual

## Purpose

This document defines routine operational procedures for the Parts Business Finder application to enable reliable, repeatable, and auditable operations.

## Operational Principles

- **Automate by default**: deployments, backups, and validation are scripted.
- **Auditability**: every production deployment creates a deployment record.
- **Safety rails**: production changes require approval and backups.
- **Observability**: monitoring and alerting are required for SLA commitments.

## Routine Operations

### Daily

- Review production dashboards (uptime, p95 latency, error rate)
- Review alerts and error tracking
- Verify backups completed successfully

### Weekly

- Validate restore procedure using staging or test environment
- Review dependency vulnerabilities
- Review access logs (AWS, GitHub, Secrets Manager)

### Monthly

- Disaster recovery restore drill (document RTO/RPO)
- Capacity and cost review
- Security review of IAM permissions

## Health Checks

### Application

- Endpoint: `GET /api/health`
- Expected response: HTTP 200
- Required checks included in payload:
  - database connectivity
  - cache connectivity
  - build/version info

### Infrastructure

- ALB target health
- ECS service running tasks == desired tasks
- RDS instance health
- ElastiCache node health

## Logging

- Application logs: CloudWatch (ECS log driver)
- Structured logging recommended (`LOG_FORMAT=json`)
- Audit trail: deployments/ directory records and CI job logs

## Backups

### Database

- Automated: daily
- Retention: 30 days (production)
- Encryption: enabled
- Restore tests: monthly minimum

Commands:

```bash
# Create manual backup
./scripts/backup/backup-database.sh production

# Verify backup
./scripts/backup/verify-backup.sh backups/production-backup-<timestamp>.dump

# Restore backup to staging
./scripts/backup/restore-database.sh backups/production-backup-<timestamp>.dump staging
```

## Database Maintenance

- Track migrations in git
- Apply to staging first
- Production migrations require backup + approval

```bash
./scripts/database/migrate.sh staging
./scripts/database/migrate.sh production --dry-run
./scripts/database/migrate.sh production
```

## Scaling Operations

### Auto-scaling

Auto-scaling is defined in `infrastructure/auto-scaling.tf`.

Key thresholds:
- CPU utilization > 75% → scale up
- Memory utilization > 80% → scale up
- Scale down when CPU < 25%

### Manual scaling

Increase ECS desired count:

```bash
aws ecs update-service --cluster <cluster> --service <service> --desired-count <n>
aws ecs wait services-stable --cluster <cluster> --services <service>
```

## Incident Management

Follow the incident response runbook:

- [`docs/runbooks/INCIDENT_RESPONSE.md`](runbooks/INCIDENT_RESPONSE.md)

## Change Management

- Production changes require:
  - passing CI
  - staging deployment
  - manual approval
  - pre-deploy backup
  - post-deploy verification

## On-call Expectations

- Acknowledge critical alerts within 5 minutes
- Start mitigation within 15 minutes
- Communicate status updates every 30 minutes during major incidents

## Audit & Compliance

- Secrets stored in AWS Secrets Manager
- Access to production requires least privilege IAM
- Maintain logs for audit retention policy

Related:
- [SLA](SLA.md)
- [Maintenance](MAINTENANCE.md)
- [Troubleshooting](TROUBLESHOOTING.md)
