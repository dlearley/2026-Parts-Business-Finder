#!/bin/bash
#
# Makefile for Backup & Recovery Operations
# Provides convenient shortcuts for common tasks
#

.PHONY: help backup backup-status restore validate test all clean init

# Default environment
ENV ?= production
BACKUP_TYPE ?= full
BACKUP_ID ?=
TARGET_TIME ?=
DATABASE ?= parts_finder

# Colors for output
RED = \033[0;31m
GREEN = \033[0;32m
YELLOW = \033[1;33m
NC = \033[0m # No Color

# Help target
help:
	@echo ""
	@echo "Backup & Recovery Operations"
	@echo "=============================="
	@echo ""
	@echo "Usage: make <target> [ENV=value] [BACKUP_TYPE=value]"
	@echo ""
	@echo "Targets:"
	@echo "  backup           - Run a full backup (default) or incremental"
	@echo "  backup-full      - Run a full database backup"
	@echo "  backup-incr      - Run an incremental backup"
	@echo "  backup-status    - Check backup status and health"
	@echo "  backup-validate  - Validate the last backup"
	@echo "  backup-list      - List recent backups"
	@echo ""
	@echo "  restore          - Restore from a specific backup"
	@echo "  pitr             - Point-in-time recovery"
	@echo "  failover         - Trigger database failover"
	@echo ""
	@echo "  test             - Run test suite"
	@echo "  test-restore     - Run restore test"
	@echo "  test-drill       - Run DR drill simulation"
	@echo ""
	@echo "  monitor          - Start monitoring dashboard"
	@echo "  check            - Run health checks"
	@echo ""
	@echo "  init             - Initialize database schema"
	@echo "  migrate          - Run database migrations"
	@echo "  seed             - Seed reference data"
	@echo ""
	@echo "  clean            - Clean up temporary files"
	@echo "  help             - Show this help message"
	@echo ""
	@echo "Examples:"
	@echo "  make backup                     # Full backup"
	@echo "  make backup BACKUP_TYPE=incr    # Incremental backup"
	@echo "  make backup ENV=staging         # Backup staging"
	@echo "  make restore BACKUP_ID=<id>     # Restore from backup"
	@echo "  make pitr TARGET_TIME='2024-01-15 14:30:00'"
	@echo ""

# Backup targets
backup:
	@echo "$(GREEN)Starting $(BACKUP_TYPE) backup...$(NC)"
	@./backup-recovery/scripts/backup/$(BACKUP_TYPE)-backup.sh

backup-full:
	@echo "$(GREEN)Starting full backup...$(NC)"
	@./backup-recovery/scripts/backup/full-backup.sh

backup-incr:
	@echo "$(GREEN)Starting incremental backup...$(NC)"
	@./backup-recovery/scripts/backup/incremental-backup.sh

backup-status:
	@echo "$(GREEN)Checking backup status...$(NC)"
	@./backup-recovery/scripts/monitoring/check-backup-status.sh

backup-validate:
	@echo "$(GREEN)Validating last backup...$(NC)"
	@./backup-recovery/scripts/backup/validate-backup.sh $(BACKUP_ID)

backup-list:
	@echo "$(GREEN)Listing recent backups...$(NC)"
	@PGPASSWORD=$$DB_PASSWORD psql -h $$DB_ENDPOINT -U $$DB_USER -d $$DB_NAME -c "SELECT backup_id, backup_type, status, start_time, end_time FROM backup_metadata ORDER BY start_time DESC LIMIT 20;"

# Recovery targets
restore:
	@echo "$(GREEN)Restoring from backup...$(NC)"
	@./backup-recovery/scripts/recovery/restore-from-backup.sh --backup-id $(BACKUP_ID) --target-database $(DATABASE)_restore

pitr:
	@echo "$(GREEN)Starting point-in-time recovery...$(NC)"
	@./backup-recovery/scripts/recovery/pitr-recovery.sh --target-time "$(TARGET_TIME)" --target-database $(DATABASE)_pitr

failover:
	@echo "$(GREEN)Triggering database failover...$(NC)"
	@./backup-recovery/scripts/recovery/failover.sh --component database

# Monitoring targets
check:
	@echo "$(GREEN)Running health checks...$(NC)"
	@./backup-recovery/scripts/monitoring/check-backup-status.sh
	@./backup-recovery/scripts/monitoring/check-replication-lag.sh

monitor:
	@echo "$(GREEN)Starting monitoring dashboard...$(NC)"
	@echo "Open CloudWatch console for dashboards"
	@aws cloudwatch list-dashboards --query "DashboardEntries[?contains(Name, 'Backup')]"

# Test targets
test:
	@echo "$(GREEN)Running test suite...$(NC)"
	@cd backup-recovery && python -m pytest tests/ -v --tb=short

test-restore:
	@echo "$(GREEN)Running restore test...$(NC)"
	@cd backup-recovery && python -m pytest tests/backup/test_backup_validation.py -v

test-drill:
	@echo "$(GREEN)Running DR drill simulation...$(NC)"
	@cd backup-recovery && python -m pytest tests/integration/test_failover_simulation.py -v

# Database targets
init:
	@echo "$(GREEN)Initializing database schema...$(NC)"
	@for f in backup-recovery/database/schema/*.sql; do \
		echo "Applying: $$f"; \
		PGPASSWORD=$$DB_PASSWORD psql -h $$DB_ENDPOINT -U $$DB_USER -d $$DB_NAME -f $$f; \
	done

migrate:
	@echo "$(GREEN)Running database migrations...$(NC)"
	@./backup-recovery/scripts/maintenance/run-migrations.sh

seed:
	@echo "$(GREEN)Seeding reference data...$(NC)"
	@./backup-recovery/scripts/maintenance/seed-data.sh

# Utility targets
clean:
	@echo "$(GREEN)Cleaning up...$(NC)"
	@rm -rf /tmp/backups/*
	@rm -rf /tmp/wal-archive/*
	@rm -rf /tmp/backup-*
	@rm -rf /tmp/pitr-*
	@echo "$(GREEN)Cleanup complete$(NC)"

# Infrastructure targets
infra-plan:
	@echo "$(GREEN)Planning infrastructure changes...$(NC)"
	@cd backup-recovery/terraform && terraform plan

infra-apply:
	@echo "$(GREEN)Applying infrastructure changes...$(NC)"
	@cd backup-recovery/terraform && terraform apply

infra-destroy:
	@echo "$(RED)Destroying infrastructure...$(NC)"
	@cd backup-recovery/terraform && terraform destroy

# Documentation targets
docs:
	@echo "$(GREEN)Building documentation...$(NC)"
	@cd backup-recovery && mkdocs build

docs-serve:
	@echo "$(GREEN)Serving documentation...$(NC)"
	@cd backup-recovery && mkdocs serve

# Deployment targets
deploy:
	@echo "$(GREEN)Deploying backup & recovery system...$(NC)"
	@make init
	@make infra-apply
	@make backup

deploy-dr-region:
	@echo "$(GREEN)Deploying DR region...$(NC)"
	@cd backup-recovery/terraform && \
		export AWS_REGION=us-west-2 && \
		terraform apply -var="aws_region=us-west-2"
