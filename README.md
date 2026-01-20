# Parts Business Finder - Backup, Recovery & Disaster Recovery

This module implements comprehensive backup, recovery, and disaster recovery (DR) strategies for the Parts Business Finder platform.

## Architecture Overview

```
Primary Region (us-east-1):
  AZ-1a:
    - RDS Primary Database
    - API Instance 1
    - Cache Node 1
  AZ-1b:
    - RDS Standby Replica
    - API Instance 2
    - Cache Node 2

Secondary Region (us-west-2) - For DR:
  AZ-2a:
    - Standby Database (replicated)
    - Standby API instances
  AZ-2b:
    - Standby Database (replicated)
    - Standby API instances
```

## RTO/RPO Targets

| Service | RTO | RPO | Availability Target |
|---------|-----|-----|---------------------|
| API Gateway/Auth | 15 min | 5 min | 99.99% |
| Core Services | 30 min | 10 min | 99.95% |
| Database (PostgreSQL) | 15 min | 5 min | 99.95% |
| Cache/Redis | 5 min | 0 min | 99.9% |
| Search/Elasticsearch | 30 min | 15 min | 99.9% |
| File Storage (S3) | 60 min | 0 min | 99.99% |

## Directory Structure

```
backup-recovery/
├── config/
│   ├── backup-config.yaml
│   ├── rds-config.yaml
│   ├── s3-config.yaml
│   └── monitoring-config.yaml
├── database/
│   ├── schema/
│   │   ├── 001_create_backup_metadata.sql
│   │   ├── 002_create_dr_drills.sql
│   │   ├── 003_create_failover_events.sql
│   │   ├── 004_create_recovery_procedures.sql
│   │   └── 005_create_backup_compliance.sql
│   ├── migrations/
│   └── seeds/
├── scripts/
│   ├── backup/
│   │   ├── full-backup.sh
│   │   ├── incremental-backup.sh
│   │   ├── wal-archive.sh
│   │   └── validate-backup.sh
│   ├── recovery/
│   │   ├── pitr-recovery.sh
│   │   ├── failover.sh
│   │   └── restore-from-backup.sh
│   ├── monitoring/
│   │   ├── check-backup-status.sh
│   │   ├── check-replication-lag.sh
│   │   └── alert-on-failure.sh
│   └── maintenance/
│       ├── rotate-credentials.sh
│       ├── cleanup-old-backups.sh
│       └── generate-reports.sh
├── runbooks/
│   ├── database-primary-failure.md
│   ├── database-complete-loss.md
│   ├── api-service-crash.md
│   ├── region-failure.md
│   ├── pitr-recovery.md
│   ├── cache-failure.md
│   ├── ssl-certificate-expiration.md
│   ├── security-incident.md
│   ├── data-corruption.md
│   └── ddos-attack.md
├── terraform/
│   ├── main.tf
│   ├── rds.tf
│   ├── s3.tf
│   ├── elasticache.tf
│   ├── backup-vault.tf
│   └── outputs.tf
├── monitoring/
│   ├── dashboards/
│   │   ├── backup-health.json
│   │   ├── replication-health.json
│   │   └── recovery-readiness.json
│   └── alerts/
│       ├── backup-failure.yaml
│       ├── replication-lag.yaml
│       └── failover-event.yaml
├── docker/
│   ├── backup-runner/
│   │   ├── Dockerfile
│   │   └── entrypoint.sh
│   └── recovery-tools/
│       ├── Dockerfile
│       └── entrypoint.sh
├── tests/
│   ├── backup/
│   │   ├── test_full_backup.py
│   │   ├── test_incremental_backup.py
│   │   └── test_backup_validation.py
│   ├── recovery/
│   │   ├── test_pitr.py
│   │   └── test_failover.py
│   └── integration/
│       ├── test_backup_restore.py
│       └── test_failover_simulation.py
├── documentation/
│   ├── backup-procedures.md
│   ├── recovery-procedures.md
│   ├── dr-drill-schedule.md
│   ├── communication-plan.md
│   └── business-continuity.md
└── README.md
```

## Quick Start

### 1. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit with your configuration
vim .env
```

### 2. Initialize Database Schema

```bash
# Apply database migrations
make migrate

# Seed reference data
make seed
```

### 3. Configure Infrastructure

```bash
# Initialize Terraform
cd terraform
terraform init
terraform plan
terraform apply
```

### 4. Run First Backup

```bash
# Execute full backup
./scripts/backup/full-backup.sh
```

## Usage

### Backup Operations

```bash
# Full database backup (daily)
./scripts/backup/full-backup.sh

# Incremental backup (every 6 hours)
./scripts/backup/incremental-backup.sh

# Validate backup integrity
./scripts/backup/validate-backup.sh <backup_id>
```

### Recovery Operations

```bash
# Point-in-time recovery
./scripts/recovery/pitr-recovery.sh --target-time "2024-01-15 14:30:00"

# Failover to standby
./scripts/recovery/failover.sh --component database

# Restore from backup
./scripts/recovery/restore-from-backup.sh --backup-id <backup_id>
```

### Monitoring

```bash
# Check backup status
./scripts/monitoring/check-backup-status.sh

# Check replication lag
./scripts/monitoring/check-replication-lag.sh

# Manual alert trigger
./scripts/monitoring/alert-on-failure.sh --severity critical --message "Test alert"
```

## DR Drill Schedule

| Week | Drill Type | Target RTO | Target RPO |
|------|------------|------------|------------|
| 1 | Database Failover | < 5 min | 0 min |
| 2 | Cache Failover | < 5 min | 0 min |
| 3 | API Instance Failure | < 2 min | N/A |
| 4 | Region Failover | < 30 min | < 10 min |

## Backup Schedule

| Backup Type | Frequency | Retention | Location |
|-------------|-----------|-----------|----------|
| Full Backup | Daily 2 AM UTC | 30 days | s3://backups/full/ |
| Incremental | Every 6 hours | 7 days | s3://backups/incremental/ |
| WAL Archives | Every 5 minutes | 7 days | s3://backups/wal/ |
| Snapshots | Weekly | 90 days | AWS RDS Snapshots |

## Configuration

### Backup Configuration (`config/backup-config.yaml`)

```yaml
backup:
  full:
    schedule: "0 2 * * *"  # Daily at 2 AM UTC
    retention_days: 30
    encryption_key: "arn:aws:kms:us-east-1:123456789:key/xxx"
    s3_path: "s3://backups/full/"
    
  incremental:
    schedule: "0 */6 * * *"  # Every 6 hours
    retention_days: 7
    encryption_key: "arn:aws:kms:us-east-1:123456789:key/xxx"
    s3_path: "s3://backups/incremental/"
    
  wal:
    archive_interval: 300  # 5 minutes in seconds
    retention_days: 7
    encryption_key: "arn:aws:kms:us-east-1:123456789:key/xxx"
    s3_path: "s3://backups/wal/"
```

### RDS Configuration (`config/rds-config.yaml`)

```yaml
rds:
  primary:
    instance_class: "db.r6g.2xlarge"
    multi_az: true
    backup_retention: 30
    auto_minor_version_upgrade: true
    maintenance_window: "sun:06:00-sun:07:00"
    
  standby:
    instance_class: "db.r6g.2xlarge"
    preferred_availability_zone: "us-east-1b"
```

## API Reference

### Backup Management API

```bash
# List all backups
GET /api/v1/backups

# Get backup details
GET /api/v1/backups/:id

# Trigger backup
POST /api/v1/backups/trigger

# Validate backup
POST /api/v1/backups/:id/validate

# Delete backup
DELETE /api/v1/backups/:id
```

### Recovery API

```bash
# Get recovery points
GET /api/v1/recovery/points

# Start PITR recovery
POST /api/v1/recovery/pitr
{
  "target_time": "2024-01-15T14:30:00Z",
  "target_database": "restore-test"
}

# Get recovery status
GET /api/v1/recovery/:id/status
```

### DR Drill API

```bash
# Schedule DR drill
POST /api/v1/dr-drills
{
  "drill_type": "database_failover",
  "scheduled_date": "2024-02-01"
}

# Execute DR drill
POST /api/v1/dr-drills/:id/execute

# Get drill results
GET /api/v1/dr-drills/:id/results
```

## Contributing

1. Follow the DR runbook template for new scenarios
2. Add unit tests for new backup/recovery scripts
3. Update documentation for any procedure changes
4. Get approval from Security team for production changes

## Support

- **On-call DBA**: See PagerDuty rotation
- **Documentation**: `/docs`
- **Runbooks**: `/runbooks`
- **Emergency Contact**: See team directory

## License

Proprietary - Parts Business Finder
