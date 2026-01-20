# Parts Business Finder - Backup & Recovery Python Package

This package provides Python utilities for backup and disaster recovery operations.

## Installation

```bash
pip install parts-finder-backup-recovery
```

## Quick Start

```python
from backup_recovery import BackupManager, RecoveryManager, Monitor

# Initialize
backup_mgr = BackupManager()
recovery_mgr = RecoveryManager()
monitor = Monitor()
```

## Components

### BackupManager

Manages backup operations:

```python
from backup_recovery import BackupManager

manager = BackupManager()

# Start a full backup
backup_id = manager.start_backup(
    backup_type="full",
    database="parts_finder"
)

# Check backup status
status = manager.get_backup_status(backup_id)
print(f"Status: {status['status']}")

# List recent backups
backups = manager.list_backups(limit=10)
```

### RecoveryManager

Handles recovery operations:

```python
from backup_recovery import RecoveryManager

manager = RecoveryManager()

# Point-in-time recovery
recovery = manager.point_in_time_recovery(
    target_time="2024-01-15 14:30:00",
    target_database="parts_finder_pitr"
)

# Full restore from backup
recovery = manager.restore_from_backup(
    backup_id="BACKUP-FULL-20240115_020000-xxxx",
    target_database="parts_finder_restore"
)

# Check recovery status
status = manager.get_recovery_status(recovery['execution_id'])
```

### Monitor

Monitoring and alerting:

```python
from backup_recovery import Monitor

monitor = Monitor()

# Get backup health
health = monitor.get_backup_health()
print(f"Success Rate: {health['success_rate']}%")

# Get replication status
replication = monitor.get_replication_status()
print(f"Replica Lag: {replication['lag_seconds']}s")

# Check for issues
issues = monitor.check_issues()
if issues:
    print(f"Found {len(issues)} issues")
```

## Configuration

Create a `config.yaml` file:

```yaml
database:
  host: "parts-finder-db.xxxx.rds.amazonaws.com"
  port: 5432
  name: "parts_finder"
  user: "db_admin"
  password: "${DB_PASSWORD}"

s3:
  bucket: "parts-finder-backups"
  region: "us-east-1"

kms:
  key_id: "arn:aws:kms:us-east-1:123456789:key/xxx"

monitoring:
  check_interval: 300
  alert_threshold: 10
```

## API Reference

### BackupManager Methods

| Method | Description |
|--------|-------------|
| `start_backup(backup_type, database)` | Start a new backup |
| `get_backup_status(backup_id)` | Get backup status |
| `list_backups(limit, backup_type)` | List recent backups |
| `validate_backup(backup_id)` | Validate a backup |
| `delete_backup(backup_id)` | Delete a backup |
| `cancel_backup(backup_id)` | Cancel a running backup |

### RecoveryManager Methods

| Method | Description |
|--------|-------------|
| `point_in_time_recovery(target_time, target_database)` | PITR recovery |
| `restore_from_backup(backup_id, target_database)` | Restore from backup |
| `get_recovery_status(execution_id)` | Get recovery status |
| `list_recovery_points(database)` | List available recovery points |
| `cancel_recovery(execution_id)` | Cancel a recovery |

### Monitor Methods

| Method | Description |
|--------|-------------|
| `get_backup_health()` | Get backup health metrics |
| `get_replication_status()` | Get replication status |
| `check_issues()` | Check for any issues |
| `get_last_backup_time()` | Get last successful backup time |
| `get_upcoming_backups()` | Get scheduled backups |

## Error Handling

```python
from backup_recovery import BackupManager, BackupError, BackupNotFoundError

manager = BackupManager()

try:
    backup_id = manager.start_backup("full", "parts_finder")
except BackupNotFoundError:
    print("Backup not found")
except BackupError as e:
    print(f"Backup failed: {e}")
```

## Examples

### Automated Backup Script

```python
#!/usr/bin/env python3
"""Automated backup script with monitoring."""

import logging
from backup_recovery import BackupManager, Monitor

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def main():
    manager = BackupManager()
    monitor = Monitor()
    
    # Check health before backup
    health = monitor.get_backup_health()
    if health['success_rate'] < 99.9:
        logger.warning(f"Backup health below target: {health['success_rate']}%")
    
    # Start backup
    logger.info("Starting full backup...")
    backup_id = manager.start_backup("full", "parts_finder")
    logger.info(f"Backup started: {backup_id}")
    
    # Wait for completion
    status = manager.wait_for_completion(backup_id, timeout=3600)
    
    if status['status'] == 'success':
        logger.info(f"Backup completed: {backup_id}")
        
        # Validate
        manager.validate_backup(backup_id)
        logger.info(f"Backup validated: {backup_id}")
    else:
        logger.error(f"Backup failed: {status.get('error')}")

if __name__ == "__main__":
    main()
```

### Recovery Check Script

```python
#!/usr/bin/env python3
"""Check recovery readiness."""

import logging
from backup_recovery import Monitor

logging.basicConfig(level=logging.INFO)
logger = logging.getName(__name__)

def main():
    monitor = Monitor()
    
    # Check backup health
    health = monitor.get_backup_health()
    logger.info(f"Backup Success Rate: {health['success_rate']}%")
    logger.info(f"Last Backup: {health['last_backup_time']}")
    
    # Check replication
    replication = monitor.get_replication_status()
    logger.info(f"Replica Lag: {replication['lag_seconds']}s")
    logger.info(f"Multi-AZ: {replication['multi_az']}")
    
    # Check for issues
    issues = monitor.check_issues()
    if issues:
        logger.warning(f"Found {len(issues)} issues:")
        for issue in issues:
            logger.warning(f"  - {issue['message']}")
    else:
        logger.info("No issues found")

if __name__ == "__main__":
    main()
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Update documentation
5. Submit pull request

## License

Proprietary - Parts Business Finder
