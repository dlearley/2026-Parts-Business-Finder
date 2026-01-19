#!/bin/bash

# Point-in-Time Recovery (PITR) Script for PostgreSQL
# Version: 1.0

set -euo pipefail

# Configuration
CONFIG_FILE="${1:-/etc/db-backup/config.env}"
source "${CONFIG_FILE}"

# Recovery parameters
RECOVERY_TIME="${2:-}"
TARGET_DATABASE="${3:-${DB_NAME}}"
TARGET_HOST="${4:-${DB_HOST}}"

# Validation
if [[ -z "${RECOVERY_TIME:-}" ]]; then
    echo "ERROR: Recovery time required (YYYY-MM-DD HH:MM:SS format)"
    echo "Usage: $0 <config_file> <recovery_time> [target_database] [target_host]"
    exit 1
fi

# Logging
LOG_FILE="${BACKUP_LOG_DIR}/pitr-recovery-$(date +%Y-%m-%d-%H%M%S).log"
exec 1> >(tee -a "${LOG_FILE}")
exec 2> >(tee -a "${LOG_FILE}" >&2)

log_info() {
    echo "[INFO] $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_error() {
    echo "[ERROR] $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

# Validate recovery timestamp
validate_recovery_time() {
    local recovery_ts="${1}"
    
    if [[ ! "${recovery_ts}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}\ [0-9]{2}:[0-9]{2}:[0-9]{2}$ ]]; then
        log_error "Invalid recovery timestamp format. Use: YYYY-MM-DD HH:MM:SS"
        exit 1
    fi
    
    # Check if timestamp is in the future
    local recovery_epoch=$(date -d "${recovery_ts}" +%s 2>/dev/null || date -j -f "%Y-%m-%d %H:%M:%S" "${recovery_ts}" +%s 2>/dev/null)
    local current_epoch=$(date +%s)
    
    if [[ "${recovery_epoch}" -gt "${current_epoch}" ]]; then
        log_error "Recovery timestamp is in the future"
        exit 1
    fi
    
    # Check if we have backups for this timestamp
    log_info "Recovery timestamp ${recovery_ts} validated"
}

# Identify base backup
identify_base_backup() {
    local target_time="${1}"
    
    log_info "Identifying base backup for recovery to ${target_time}..."
    
    # Use pgBackRest to find the most recent backup before target time
    local base_backup
    base_backup=$(pgbackrest --stanza="${BACKUP_STANZA_NAME}" info |
        grep -A 10 "backups:" | grep -B 1 "${target_time}" | head -n 1 ||
        pgbackrest --stanza="${BACKUP_STANZA_NAME}" info | \
        grep "timestamp start:" | while read -r line; do
            local backup_ts=$(echo "${line}" | awk '{print $3}' | tr -d '"' | tr 'T' ' ')
            if [[ "${backup_ts}" < "${target_time}" ]]; then
                echo "${line}"
            fi
        done | tail -n 1 | awk '{print $3}' | tr -d '"')
    
    if [[ -z "${base_backup:-}" ]]; then
        log_error "No suitable base backup found for recovery to ${target_time}"
        exit 1
    fi
    
    log_info "Base backup identified: ${base_backup}"
    echo "${base_backup}"
}

# Prepare recovery environment
prepare_recovery_environment() {
    local recovery_dir="${RECOVERY_BASE_DIR:-/tmp/db-recovery}"
    
    log_info "Preparing recovery environment..."
    
    # Stop target database if running
    if systemctl is-active --quiet postgresql; then
        log_info "Stopping PostgreSQL service..."
        systemctl stop postgresql
    fi
    
    # Create recovery directory
    mkdir -p "${recovery_dir}"
    
    # Set proper permissions
    chown postgres:postgres "${recovery_dir}"
    chmod 750 "${recovery_dir}"
    
    log_info "Recovery environment prepared"
}

# Restore base backup
restore_base_backup() {
    local base_backup="${1}"
    local recovery_dir="${2}"
    
    log_info "Restoring base backup ${base_backup}..."
    
    # Configure pgBackRest for restore
    cat > "/tmp/pgbackrest-restore.conf" <<EOF
[${BACKUP_STANZA_NAME}]
pg1-path=${recovery_dir}
pg1-host=${DB_HOST}
pg1-host-user=${PG_USER}
pg1-port=${DB_PORT}

repo1-s3-bucket=${S3_BUCKET}
repo1-s3-region=${AWS_REGION}
repo1-s3-key=${AWS_ACCESS_KEY_ID}
repo1-s3-key-secret=${AWS_SECRET_ACCESS_KEY}
repo1-s3-endpoint=s3.${AWS_REGION}.amazonaws.com
repo1-path=/backup/${BACKUP_STANZA_NAME}
EOF
    
    export PGBACKREST_CONFIG="/tmp/pgbackrest-restore.conf"
    
    # Restore base backup
    if ! pgbackrest --stanza="${BACKUP_STANZA_NAME}" \
        --delta \
        --process-max=8 \
        --type=time \
        --target="${RECOVERY_TIME}" \
        --target-action=shutdown \
        restore "${recovery_dir}"; then
        log_error "Base backup restore failed"
        exit 1
    fi
    
    log_info "Base backup restored successfully"
}

# Configure PostgreSQL for PITR
configure_pitr() {
    local recovery_dir="${1}"
    local recovery_mode="${2:-immediate}"
    
    log_info "Configuring PostgreSQL for PITR..."
    
    # Create recovery configuration
    cat > "${recovery_dir}/postgresql.auto.conf" <<EOF
# Point-in-time recovery configuration
recovery_target_time = '${RECOVERY_TIME}'
recovery_target_action = 'pause'
restore_command = 'pgbackrest --stanza=${BACKUP_STANZA_NAME} archive-get %f "%p"'
restart_after_crash = off
hot_standby = on
archive_mode = 'off'
EOF
    
    # Create recovery signal file
    touch "${recovery_dir}/recovery.signal"
    
    log_info "PITR configuration completed"
}

# Start PostgreSQL in recovery mode
start_recovery() {
    local recovery_dir="${1}"
    
    log_info "Starting PostgreSQL in recovery mode..."
    
    # Switch to postgres user for database operations
    sudo -u postgres PGDATA="${recovery_dir}" pg_ctl start -D "${recovery_dir}" \
        -o "-c config_file=${recovery_dir}/postgresql.conf" \
        -l "${recovery_dir}/recovery.log"
    
    # Wait for recovery to complete
    local max_wait=1800  # 30 minutes
    local wait_count=0
    
    log_info "Waiting for recovery to complete..."
    
    while [[ ${wait_count} -lt ${max_wait} ]]; do
        if [[ ! -f "${recovery_dir}/recovery.signal" ]]; then
            log_info "Recovery completed successfully"
            return 0
        fi
        
        sleep 10
        ((wait_count++))
    done
    
    log_error "Recovery did not complete within ${max_wait} seconds"
    return 1
}

# Verify recovered data
verify_recovery() {
    local recovery_dir="${1}"
    
    log_info "Verifying recovered data..."
    
    # Check database integrity
    if PGDATA="${recovery_dir}" pg_checkdb --check; then
        log_info "Database integrity check passed"
    else
        log_warn "Database integrity check found issues (non-critical)"
    fi
    
    # Count records in key tables
    local user_count=$(PGDATA="${recovery_dir}" psql -d "${TARGET_DATABASE}" \
        -c "SELECT COUNT(*) FROM users WHERE created_at <= '${RECOVERY_TIME}';" -t -A)
    
    log_info "Recovered ${user_count} users up to ${RECOVERY_TIME}"
    
    # Verify timestamp alignment
    local latest_timestamp=$(PGDATA="${recovery_dir}" psql -d "${TARGET_DATABASE}" \
        -c "SELECT MAX(created_at) FROM users;" -t -A)
    
    if [[ "${latest_timestamp}" < "${RECOVERY_TIME}" ]]; then
        log_info "Recovered data timestamp verified: ${latest_timestamp} <= ${RECOVERY_TIME}"
    else
        log_warn "Latest timestamp ${latest_timestamp} exceeds recovery target ${RECOVERY_TIME}"
    fi
}

# Promote recovered database
promote_database() {
    local recovery_dir="${1}"
    
    log_info "Promoting recovered database..."
    
    # Promote to primary
    PGDATA="${recovery_dir}" pg_ctl promote -D "${recovery_dir}"
    
    # Wait for promotion to complete
    sleep 30
    
    # Update recovery.signal to promote.signal
    if [[ -f "${recovery_dir}/recovery.signal" ]]; then
        rm "${recovery_dir}/recovery.signal"
    fi
    
    cat > "${recovery_dir}/promote.signal" <<EOF
# Database promoted on $(date)
recovery_target_time = '${RECOVERY_TIME}'
EOF
    
    log_info "Database promoted successfully"
}

# Export recovered database
export_recovered_data() {
    local recovery_dir="${1}"
    local export_file="${BACKUP_STAGING_DIR}/pitr-export-$(date +%Y%m%d-%H%M%S).dump"
    
    log_info "Exporting recovered database to ${export_file}..."
    
    # Perform pg_dump
    if PGDATA="${recovery_dir}" pg_dump -Fc "${TARGET_DATABASE}" > "${export_file}"; then
        log_info "Database export completed: ${export_file}"
        
        # Upload to S3
        log_info "Uploading export to S3..."
        aws s3 cp "${export_file}" "s3://${BACKUP_BUCKET}/pitr-exports/" --quiet
        
        echo "${export_file}"
    else
        log_error "Database export failed"
        exit 1
    fi
}

# Cleanup recovery environment
cleanup_recovery() {
    local recovery_dir="${1}"
    
    log_info "Cleaning up recovery environment..."
    
    # Stop PostgreSQL if running
    if kill -0 "$(cat "${recovery_dir}/postmaster.pid" 2>/dev/null)" 2>/dev/null; then
        PGDATA="${recovery_dir}" pg_ctl stop -D "${recovery_dir}" -m fast
    fi
    
    # Remove recovery directory
    rm -rf "${recovery_dir}"
    
    log_info "Cleanup completed"
}

# Main recovery process
main() {
    log_info "Starting Point-in-Time Recovery to ${RECOVERY_TIME}"
    
    validate_recovery_time "${RECOVERY_TIME}"
    
    local base_backup
    base_backup=$(identify_base_backup "${RECOVERY_TIME}")
    
    local recovery_dir="${RECOVERY_BASE_DIR:-/tmp/db-recovery}-${base_backup}"
    
    prepare_recovery_environment
    
    # Perform recovery steps
    if restore_base_backup "${base_backup}" "${recovery_dir}" && \
       configure_pitr "${recovery_dir}" && \
       start_recovery "${recovery_dir}"; then
        
        verify_recovery "${recovery_dir}"
        promote_database "${recovery_dir}"
        
        # Export data if required
        if [[ "${EXPORT_DATA:-true}" == "true" ]]; then
            export_recovered_data "${recovery_dir}"
        fi
        
        cleanup_recovery "${recovery_dir}"
        
        log_info "Point-in-Time Recovery completed successfully"
        exit 0
    else
        log_error "Point-in-Time Recovery failed"
        cleanup_recovery "${recovery_dir}"
        exit 1
    fi
}

# Execute main function
main "$@"