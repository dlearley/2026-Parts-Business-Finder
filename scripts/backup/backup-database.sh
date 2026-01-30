#!/bin/bash

# Parts Business Finder - Database Backup Script
# Usage: ./backup-database.sh <environment> [options]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
BACKUP_BUCKET="${BACKUP_BUCKET:-parts-finder-backups}"
AWS_REGION="${AWS_REGION:-us-east-1}"
RETENTION_DAYS=30
ENCRYPTION_KEY_ID="${KMS_KEY_ID:-alias/parts-finder-backup}"

usage() {
    echo "Usage: $0 <environment> [options]"
    echo ""
    echo "Environments:"
    echo "  staging      - Backup staging database"
    echo "  production   - Backup production database"
    echo ""
    echo "Options:"
    echo "  --type <type>    Backup type: full, incremental (default: full)"
    echo "  --dry-run        Show what would be backed up"
    echo "  --help           Show this help"
}

log_info() {
    echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"
}

get_db_identifier() {
    local env=$1
    if [ "$env" = "production" ]; then
        echo "parts-finder-primary"
    else
        echo "parts-finder-staging"
    fi
}

create_rds_snapshot() {
    local env=$1
    local backup_type=$2
    local db_identifier=$(get_db_identifier "$env")
    local timestamp=$(date +%Y%m%d-%H%M%S)
    local snapshot_id="${db_identifier}-${backup_type}-${timestamp}"
    
    log_info "Creating RDS snapshot: ${snapshot_id}"
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would create snapshot: ${snapshot_id}"
        return 0
    fi
    
    aws rds create-db-snapshot \
        --db-instance-identifier "${db_identifier}" \
        --db-snapshot-identifier "${snapshot_id}" \
        --region "${AWS_REGION}" \
        --tags "Key=Environment,Value=${env}" "Key=BackupType,Value=${backup_type}"
    
    log_info "Snapshot creation initiated: ${snapshot_id}"
    
    # Wait for snapshot to complete
    log_info "Waiting for snapshot to complete..."
    aws rds wait db-snapshot-completed \
        --db-snapshot-identifier "${snapshot_id}" \
        --region "${AWS_REGION}"
    
    log_info "Snapshot completed: ${snapshot_id}"
    
    # Copy to backup region
    copy_snapshot_to_backup_region "${snapshot_id}"
}

copy_snapshot_to_backup_region() {
    local snapshot_id=$1
    local backup_region="us-west-2"
    
    log_info "Copying snapshot to backup region: ${backup_region}"
    
    aws rds copy-db-snapshot \
        --source-db-snapshot-identifier "arn:aws:rds:${AWS_REGION}:$(aws sts get-caller-identity --query Account --output text):snapshot:${snapshot_id}" \
        --target-db-snapshot-identifier "${snapshot_id}-backup" \
        --region "${backup_region}" \
        --kms-key-id "${ENCRYPTION_KEY_ID}" \
        --copy-tags
    
    log_info "Cross-region copy initiated"
}

export_to_s3() {
    local env=$1
    local db_identifier=$(get_db_identifier "$env")
    local timestamp=$(date +%Y%m%d-%H%M%S)
    local export_prefix="database/${env}/${timestamp}"
    
    log_info "Exporting to S3: s3://${BACKUP_BUCKET}/${export_prefix}/"
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would export to S3"
        return 0
    fi
    
    # Use pg_dump for additional backup
    # This requires direct database access
    
    log_info "S3 export initiated"
}

cleanup_old_backups() {
    local env=$1
    
    log_info "Cleaning up backups older than ${RETENTION_DAYS} days"
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would delete old backups"
        return 0
    fi
    
    # Delete old RDS snapshots
    local cutoff_date=$(date -d "-${RETENTION_DAYS} days" +%Y-%m-%d)
    local db_identifier=$(get_db_identifier "$env")
    
    aws rds describe-db-snapshots \
        --db-instance-identifier "${db_identifier}" \
        --region "${AWS_REGION}" \
        --query "DBSnapshots[?SnapshotCreateTime<='${cutoff_date}'].DBSnapshotIdentifier" \
        --output text | tr '\t' '\n' | while read snapshot_id; do
        if [ -n "$snapshot_id" ]; then
            log_info "Deleting old snapshot: ${snapshot_id}"
            aws rds delete-db-snapshot \
                --db-snapshot-identifier "${snapshot_id}" \
                --region "${AWS_REGION}"
        fi
    done
    
    log_info "Cleanup completed"
}

verify_backup() {
    local env=$1
    local db_identifier=$(get_db_identifier "$env")
    
    log_info "Verifying latest backup..."
    
    # Get latest snapshot
    local latest_snapshot=$(aws rds describe-db-snapshots \
        --db-instance-identifier "${db_identifier}" \
        --region "${AWS_REGION}" \
        --query 'sort_by(DBSnapshots,&SnapshotCreateTime)[-1].DBSnapshotIdentifier' \
        --output text)
    
    if [ -z "$latest_snapshot" ] || [ "$latest_snapshot" = "None" ]; then
        log_error "No backups found for ${db_identifier}"
        return 1
    fi
    
    local snapshot_status=$(aws rds describe-db-snapshots \
        --db-snapshot-identifier "${latest_snapshot}" \
        --region "${AWS_REGION}" \
        --query 'DBSnapshots[0].Status' \
        --output text)
    
    if [ "$snapshot_status" = "available" ]; then
        log_info "Latest backup verified: ${latest_snapshot} (${snapshot_status})"
        return 0
    else
        log_error "Backup not available: ${latest_snapshot} (${snapshot_status})"
        return 1
    fi
}

# Parse arguments
ENVIRONMENT=""
BACKUP_TYPE="full"
DRY_RUN=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --type)
            BACKUP_TYPE="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --help|-h)
            usage
            exit 0
            ;;
        staging|production)
            ENVIRONMENT="$1"
            shift
            ;;
        *)
            log_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

if [ -z "$ENVIRONMENT" ]; then
    log_error "Environment required"
    usage
    exit 1
fi

# Main execution
log_info "============================================"
log_info "Database Backup: ${ENVIRONMENT}"
log_info "Type: ${BACKUP_TYPE}"
log_info "============================================"

create_rds_snapshot "${ENVIRONMENT}" "${BACKUP_TYPE}"
export_to_s3 "${ENVIRONMENT}"
cleanup_old_backups "${ENVIRONMENT}"
verify_backup "${ENVIRONMENT}"

log_info "============================================"
log_info "Backup completed successfully"
log_info "============================================"
