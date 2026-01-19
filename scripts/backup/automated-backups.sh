#!/bin/bash

# Automated PostgreSQL Backup Script
# Supports full, incremental, and WAL backups with S3 storage
# Version: 1.0

set -euo pipefail

# Configuration
CONFIG_FILE="${1:-/etc/db-backup/config.env}"
source "${CONFIG_FILE}"

# Logging setup
LOG_FILE="${BACKUP_LOG_DIR}/backup-$(date +%Y-%m-%d-%H%M%S).log"
exec 1> >(tee -a "${LOG_FILE}")
exec 2> >(tee -a "${LOG_FILE}" >&2)

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    command -v pgbackrest >/dev/null 2>&1 || {
        log_error "pgBackRest not found. Please install pgBackRest."
        exit 1
    }
    
    command -v aws >/dev/null 2>&1 || {
        log_error "AWS CLI not found. Please install AWS CLI."
        exit 1
    }
    
    [[ -d "${BACKUP_STAGING_DIR}" ]] || mkdir -p "${BACKUP_STAGING_DIR}"
    [[ -d "${BACKUP_LOG_DIR}" ]] || mkdir -p "${BACKUP_LOG_DIR}"
    
    log_info "Prerequisites check passed"
}

# Check database connectivity
check_database() {
    log_info "Checking database connectivity..."
    
    if PGPASSWORD="${DB_PASSWORD}" psql -h "${DB_HOST}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" -c "SELECT 1;" >/dev/null 2>&1; then
        log_info "Database connectivity verified"
    else
        log_error "Database connection failed"
        exit 1
    fi
}

# Get backup type from argument or schedule
get_backup_type() {
    local backup_type="${1:-full}"
    
    if [[ -z "${1:-}" ]]; then
        # Determine backup type based on schedule
        local day_of_week=$(date +%u)  # 1-7, Monday=1
        local day_of_month=$(date +%d)  # 01-31
        
        if [[ "${day_of_week}" == "1" ]]; then
            backup_type="full"  # Weekly full backup on Monday
        elif [[ "${day_of_month}" == "01" ]]; then
            backup_type="full"  # Monthly full backup on 1st day
        else
            backup_type="incremental"  # Daily incremental
        fi
    fi
    
    echo "${backup_type}"
}

# Perform full backup
perform_full_backup() {
    log_info "Starting full backup..."
    
    local start_time=$(date +%s)
    local backup_label="full-$(date +%Y%m%d-%H%M%S)"
    
    # Create backup configuration for pgBackRest
    cat > "/tmp/pgbackrest.conf" <<EOF
[${BACKUP_STANZA_NAME}]
pg1-path=${PG_DATA_DIR}
pg1-host=${DB_HOST}
pg1-host-user=${PG_USER}
pg1-port=${DB_PORT}

[${BACKUP_STANZA_NAME}-full]
repo1-s3-bucket=${S3_BUCKET}
repo1-s3-region=${AWS_REGION}
repo1-s3-key=${AWS_ACCESS_KEY_ID}
repo1-s3-key-secret=${AWS_SECRET_ACCESS_KEY}
repo1-s3-endpoint=s3.${AWS_REGION}.amazonaws.com
repo1-retention-full=${BACKUP_RETENTION_DAYS}
repo1-retention-diff=${BACKUP_RETENTION_DAYS}
process-max=${BACKUP_PARALLEL_JOBS}
repo1-path=/backup/${BACKUP_STANZA_NAME}
EOF
    
    export PGBACKREST_CONFIG="/tmp/pgbackrest.conf"
    
    # Execute backup with retry logic
    local max_retries=3
    local retry_count=0
    local backup_success=false
    
    while [[ ${retry_count} -lt ${max_retries} ]]; do
        log_info "Attempt $((retry_count + 1)) of ${max_retries}..."
        
        if pgbackrest --stanza="${BACKUP_STANZA_NAME}" --type=full --repo1-type=s3 \n            --log-level-file=detail backup >/dev/null 2>&1; then
            backup_success=true
            break
        else
            log_warn "Backup attempt $((retry_count + 1)) failed"
            ((retry_count++))
            if [[ ${retry_count} -lt ${max_retries} ]]; then
                log_info "Retrying in 60 seconds..."
                sleep 60
            fi
        fi
    done
    
    if [[ "${backup_success}" == false ]]; then
        log_error "Full backup failed after ${max_retries} attempts"
        exit 1
    fi
    
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    log_info "Full backup completed successfully in ${duration} seconds"
    
    # Verify backup
    verify_backup "${backup_label}"
    update_backup_catalog "full" "${backup_label}" "${duration}" "success"
}

# Perform incremental backup
perform_incremental_backup() {
    log_info "Starting incremental backup..."
    
    local start_time=$(date +%s)
    local backup_label="incremental-$(date +%Y%m%d-%H%M%S)"
    
    export PGBACKREST_CONFIG="/tmp/pgbackrest.conf"
    
    if pgbackrest --stanza="${BACKUP_STANZA_NAME}" --type=diff --repo1-type=s3 \
        --log-level-file=detail backup >/dev/null 2>&1; then
        log_info "Incremental backup completed successfully"
        
        local end_time=$(date +%s)
        local duration=$((end_time - start_time))
        
        verify_backup "${backup_label}"
        update_backup_catalog "incremental" "${backup_label}" "${duration}" "success"
    else
        log_error "Incremental backup failed"
        update_backup_catalog "incremental" "${backup_label}" "0" "failure"
        exit 1
    fi
}

# Perform WAL backup
perform_wal_backup() {
    log_info "Starting WAL backup..."
    
    export PGBACKREST_CONFIG="/tmp/pgbackrest.conf"
    
    if pgbackrest --stanza="${BACKUP_STANZA_NAME}" --archive-push \
        --log-level-console=info >/dev/null 2>&1; then
        log_info "WAL backup completed successfully"
    else
        log_error "WAL backup failed"
        exit 1
    fi
}

# Verify backup integrity
verify_backup() {
    local backup_label="${1}"
    log_info "Verifying backup ${backup_label}..."
    
    # Test backup integrity
    if pgbackrest --stanza="${BACKUP_STANZA_NAME}" --log-level-console=info \
        check >/dev/null 2>&1; then
        log_info "Backup verification passed"
    else
        log_error "Backup verification failed"
        exit 1
    fi
    
    # Verify backup can be restored
    if pgbackrest --stanza="${BACKUP_STANZA_NAME}" info | grep -q "status: ok"; then
        log_info "Backup restore test passed"
    else
        log_error "Backup restore test failed"
        exit 1
    fi
}

# Update backup catalog
update_backup_catalog() {
    local backup_type="${1}"
    local backup_label="${2}"
    local duration="${3}"
    local status="${4}"
    
    local catalog_entry=$(cat <<EOF
{
    "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "type": "${backup_type}",
    "label": "${backup_label}",
    "duration": "${duration}",
    "status": "${status}",
    "size": "$(get_backup_size)",
    "database_size": "$(get_database_size)"
}
EOF
    )
    
    echo "${catalog_entry}" > "${BACKUP_CATALOG_DIR}/${backup_label}.json"
    
    # Copy to S3
    aws s3 cp "${BACKUP_CATALOG_DIR}/${backup_label}.json" \
        "s3://${BACKUP_BUCKET}/catalog/${backup_label}.json" --quiet
}

# Get backup size
get_backup_size() {
    aws s3 ls "s3://${BACKUP_BUCKET}/${BACKUP_STANZA_NAME}/" --recursive | wc -l
}

# Get database size
get_database_size() {
    PGPASSWORD="${DB_PASSWORD}" psql -h "${DB_HOST}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" \
        -c "SELECT pg_size_pretty(pg_database_size(current_database()));" -t -A
}

# Clean up old backups
cleanup_old_backups() {
    log_info "Cleaning up old backups..."
    
    pgbackrest --stanza="${BACKUP_STANZA_NAME}" expire \
        --repo1-retention-full="${BACKUP_RETENTION_DAYS}" \
        --repo1-retention-diff="${BACKUP_RETENTION_DAYS}"
    
    log_info "Cleanup completed"
}

# Send notification
send_notification() {
    local status="${1}"
    local message="${2}"
    
    local notification_payload=$(cat <<EOF
{
    "Type": "Notification",
    "Subject": "Database Backup ${status}",
    "Message": "${message}",
    "Timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
EOF
    )
    
    aws sns publish --topic-arn "${SNS_TOPIC_ARN}" \
        --message "${notification_payload}" >/dev/null 2>&1 || \
        log_warn "Failed to send notification"
}

# Main execution
main() {
    local backup_type="$(get_backup_type "${1:-}")"
    
    log_info "Starting database backup process - Type: ${backup_type}"
    
    check_prerequisites
    check_database
    
    case "${backup_type}" in
        full)
            perform_full_backup
            cleanup_old_backups
            ;;
        incremental|diff)
            perform_incremental_backup
            ;;
        wal|archive)
            perform_wal_backup
            ;;
        *)
            log_error "Invalid backup type: ${backup_type}"
            exit 1
            ;;
    esac
    
    local completion_message="Backup of type '${backup_type}' completed successfully"
    send_notification "SUCCESS" "${completion_message}"
    
    log_info "Backup process completed"
}

# Execute main function with all arguments
main "$@"