#!/bin/bash
# Automated Backup System Implementation
# This script implements the comprehensive backup automation for BC/DR

set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../config/backup/backup-config.yaml"
LOG_FILE="/var/log/bcdr-backup.log"
PID_FILE="/var/run/bcdr-backup.pid"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging function
log() {
    local level="$1"
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "[$timestamp] [$level] $message" | tee -a "$LOG_FILE"
}

log_info() {
    log "INFO" "$@"
}

log_warn() {
    log "WARN" "$@"
}

log_error() {
    log "ERROR" "$@"
}

# Load configuration
load_config() {
    if [[ ! -f "$CONFIG_FILE" ]]; then
        log_error "Configuration file not found: $CONFIG_FILE"
        exit 1
    fi
    
    # Parse YAML config using Python (more reliable than bash)
    export $(python3 -c "
import yaml
import os

with open('$CONFIG_FILE', 'r') as f:
    config = yaml.safe_load(f)

# Export all config variables
for key, value in config.items():
    if isinstance(value, dict):
        for subkey, subvalue in value.items():
            print(f'{key}_{subkey}={subvalue}')
    else:
        print(f'{key}={value}')
")
}

# Database backup function
backup_database() {
    local backup_type="${1:-incremental}"
    local timestamp=$(date '+%Y%m%d_%H%M%S')
    local backup_name="${backup_type}_backup_${timestamp}"
    
    log_info "Starting $backup_type database backup: $backup_name"
    
    # Create backup directory
    local backup_dir="/tmp/database-backup-${backup_name}"
    mkdir -p "$backup_dir"
    
    # Get database connection info from environment variables
    local db_host="${DATABASE_HOST:-localhost}"
    local db_port="${DATABASE_PORT:-5432}"
    local db_name="${DATABASE_NAME:-maindb}"
    local db_user="${DATABASE_USER:-postgres}"
    local db_password="${DATABASE_PASSWORD}"
    
    if [[ -z "$db_password" ]]; then
        log_error "Database password not found in environment variables"
        return 1
    fi
    
    # Create backup based on type
    case "$backup_type" in
        "full")
            log_info "Creating full database backup..."
            PGPASSWORD="$db_password" pg_dump \
                -h "$db_host" \
                -p "$db_port" \
                -U "$db_user" \
                -d "$db_name" \
                --verbose \
                --clean \
                --if-exists \
                --create \
                --format=custom \
                --file="${backup_dir}/full_backup.sql" \
                || {
                    log_error "Full backup failed"
                    return 1
                }
            ;;
        "incremental")
            log_info "Creating incremental database backup..."
            # Use WAL archiving for incremental backups
            PGPASSWORD="$db_password" pg_basebackup \
                -h "$db_host" \
                -p "$db_port" \
                -U "$db_user" \
                -D "$backup_dir" \
                --verbose \
                --progress \
                --format=tar \
                --wal-method=stream \
                || {
                    log_error "Incremental backup failed"
                    return 1
                }
            ;;
        *)
            log_error "Unknown backup type: $backup_type"
            return 1
            ;;
    esac
    
    # Calculate checksum
    local checksum_file="${backup_dir}/checksum.txt"
    find "$backup_dir" -type f -not -name "checksum.txt" -exec sha256sum {} \; > "$checksum_file"
    
    # Encrypt backup
    local encrypted_backup="${backup_dir}.enc"
    tar -czf - -C "$backup_dir" . | \
        gpg --cipher-algo AES256 --compress-algo 1 --s2k-mode 3 \
            --s2k-digest-algo SHA512 --s2k-count 65536 \
            --symmetric --output "$encrypted_backup" \
            --passphrase "${BACKUP_ENCRYPTION_KEY}" \
            || {
                log_error "Backup encryption failed"
                return 1
            }
    
    # Upload to primary region S3
    local s3_bucket="${PRIMARY_BACKUP_BUCKET}"
    local s3_key="incremental/${backup_name}.tar.gz.gpg"
    
    if [[ "$backup_type" == "full" ]]; then
        s3_key="full/${backup_name}.tar.gz.gpg"
    fi
    
    aws s3 cp "$encrypted_backup" "s3://${s3_bucket}/${s3_key}" \
        --storage-class STANDARD_IA \
        || {
            log_error "Failed to upload backup to S3"
            return 1
        }
    
    # Upload to secondary region S3 for cross-region replication
    local secondary_bucket="${SECONDARY_BACKUP_BUCKET}"
    aws s3 cp "$encrypted_backup" "s3://${secondary_bucket}/${s3_key}" \
        --storage-class STANDARD_IA \
        || {
            log_warn "Failed to upload backup to secondary region"
            # Continue, don't fail on secondary upload
        }
    
    # Cleanup local files
    rm -rf "$backup_dir" "$encrypted_backup"
    
    # Record backup metadata
    local metadata_file="/tmp/backup-metadata-${backup_name}.json"
    cat > "$metadata_file" << EOF
{
    "backup_name": "$backup_name",
    "backup_type": "$backup_type",
    "timestamp": "$(date -Iseconds)",
    "database_host": "$db_host",
    "database_name": "$db_name",
    "backup_size": "$(du -sh "$encrypted_backup" | cut -f1)",
    "checksum_file": "s3://${s3_bucket}/${s3_key}.sha256",
    "primary_s3_location": "s3://${s3_bucket}/${s3_key}",
    "secondary_s3_location": "s3://${secondary_bucket}/${s3_key}",
    "status": "completed"
}
EOF
    
    aws s3 cp "$metadata_file" "s3://${s3_bucket}/metadata/${backup_name}.json" \
        || log_warn "Failed to upload metadata"
    
    # Cleanup metadata file
    rm -f "$metadata_file"
    
    log_info "Database backup completed successfully: $backup_name"
    
    # Send backup completion notification
    send_notification "backup_success" "$backup_name" "$backup_type"
    
    return 0
}

# Configuration backup function
backup_configuration() {
    local timestamp=$(date '+%Y%m%d_%H%M%S')
    local backup_name="config_backup_${timestamp}"
    
    log_info "Starting configuration backup: $backup_name"
    
    local backup_dir="/tmp/config-backup-${backup_name}"
    mkdir -p "$backup_dir"
    
    # Backup Kubernetes configurations
    if command -v kubectl &> /dev/null; then
        log_info "Backing up Kubernetes configurations..."
        kubectl get all,configmaps,secrets,pvc,ingresses,services \
            --all-namespaces -o yaml > "${backup_dir}/kubernetes-config.yaml" \
            || log_warn "Failed to backup some Kubernetes resources"
        
        # Backup Helm releases
        if command -v helm &> /dev/null; then
            helm list -A -o yaml > "${backup_dir}/helm-releases.yaml" \
                || log_warn "Failed to backup Helm releases"
        fi
    fi
    
    # Backup environment variables
    printenv > "${backup_dir}/environment-vars.txt"
    
    # Backup Terraform state
    if [[ -d "/opt/terraform/state" ]]; then
        cp -r /opt/terraform/state/* "${backup_dir}/terraform-state/" \
            || log_warn "Failed to backup Terraform state"
    fi
    
    # Backup CI/CD configurations
    for config_dir in .github .gitlab-ci.yml .circleci azure-pipelines.yml; do
        if [[ -d "$config_dir" || -f "$config_dir" ]]; then
            cp -r "$config_dir" "${backup_dir}/cicd-config/" \
                || log_warn "Failed to backup $config_dir"
        fi
    done
    
    # Create archive
    local config_archive="${backup_dir}.tar.gz"
    tar -czf "$config_archive" -C "$backup_dir" . \
        || {
            log_error "Configuration backup failed"
            return 1
        }
    
    # Upload to S3
    local s3_bucket="${PRIMARY_CONFIG_BACKUP_BUCKET}"
    aws s3 cp "$config_archive" "s3://${s3_bucket}/config/${backup_name}.tar.gz" \
        --storage-class STANDARD_IA \
        || {
            log_error "Failed to upload configuration backup to S3"
            return 1
        }
    
    # Cleanup
    rm -rf "$backup_dir" "$config_archive"
    
    log_info "Configuration backup completed successfully: $backup_name"
    
    # Send notification
    send_notification "config_backup_success" "$backup_name" "configuration"
    
    return 0
}

# Application data backup function
backup_application_data() {
    local timestamp=$(date '+%Y%m%d_%H%M%S')
    local backup_name="appdata_backup_${timestamp}"
    
    log_info "Starting application data backup: $backup_name"
    
    local backup_dir="/tmp/appdata-backup-${backup_name}"
    mkdir -p "$backup_dir"
    
    # Backup Redis data
    if command -v redis-cli &> /dev/null; then
        log_info "Backing up Redis data..."
        local redis_host="${REDIS_HOST:-localhost}"
        local redis_port="${REDIS_PORT:-6379}"
        
        redis-cli -h "$redis_host" -p "$redis_port" --rdb "${backup_dir}/redis-data.rdb" \
            || log_warn "Redis backup failed"
    fi
    
    # Backup Elasticsearch data
    if command -v curl &> /dev/null && [[ -n "${ELASTICSEARCH_URL:-}" ]]; then
        log_info "Backing up Elasticsearch data..."
        curl -X PUT "${ELASTICSEARCH_URL}/_snapshot/backup-repository/snapshot_${timestamp}" \
            -H 'Content-Type: application/json' \
            -d '{"indices": "_all", "ignore_unavailable": true, "include_global_state": false}' \
            || log_warn "Elasticsearch backup failed"
    fi
    
    # Backup application files
    if [[ -d "/var/www/html" ]]; then
        tar -czf "${backup_dir}/application-files.tar.gz" -C /var/www/html . \
            || log_warn "Application files backup failed"
    fi
    
    # Create archive
    local data_archive="${backup_dir}.tar.gz"
    tar -czf "$data_archive" -C "$backup_dir" . \
        || {
            log_error "Application data backup failed"
            return 1
        }
    
    # Upload to S3
    local s3_bucket="${PRIMARY_BACKUP_BUCKET}"
    aws s3 cp "$data_archive" "s3://${s3_bucket}/application-data/${backup_name}.tar.gz" \
        --storage-class STANDARD_IA \
        || {
            log_error "Failed to upload application data backup to S3"
            return 1
        }
    
    # Cleanup
    rm -rf "$backup_dir" "$data_archive"
    
    log_info "Application data backup completed successfully: $backup_name"
    
    # Send notification
    send_notification "appdata_backup_success" "$backup_name" "application-data"
    
    return 0
}

# Backup verification function
verify_backup() {
    local backup_s3_key="$1"
    local backup_type="${2:-incremental}"
    
    log_info "Verifying backup: $backup_s3_key"
    
    local s3_bucket="${PRIMARY_BACKUP_BUCKET}"
    local temp_file="/tmp/backup-verify-$(date +%s).tar.gz.gpg"
    
    # Download backup
    aws s3 cp "s3://${s3_bucket}/${backup_s3_key}" "$temp_file" \
        || {
            log_error "Failed to download backup for verification"
            rm -f "$temp_file"
            return 1
        }
    
    # Decrypt backup
    local decrypted_file="/tmp/decrypted-backup-$(date +%s).tar.gz"
    gpg --decrypt --passphrase "${BACKUP_ENCRYPTION_KEY}" \
        --output "$decrypted_file" "$temp_file" \
        || {
            log_error "Failed to decrypt backup"
            rm -f "$temp_file" "$decrypted_file"
            return 1
        }
    
    # Verify archive integrity
    tar -tzf "$decrypted_file" > /dev/null \
        || {
            log_error "Backup archive is corrupted"
            rm -f "$temp_file" "$decrypted_file"
            return 1
        }
    
    # Extract and verify checksum
    local temp_dir="/tmp/verify-backup-$(date +%s)"
    mkdir -p "$temp_dir"
    tar -xzf "$decrypted_file" -C "$temp_dir" \
        || {
            log_error "Failed to extract backup"
            rm -f "$temp_file" "$decrypted_file"
            rm -rf "$temp_dir"
            return 1
        }
    
    if [[ -f "${temp_dir}/checksum.txt" ]]; then
        cd "$temp_dir"
        if sha256sum -c checksum.txt > /dev/null 2>&1; then
            log_info "Backup checksum verification passed"
        else
            log_error "Backup checksum verification failed"
            rm -f "$temp_file" "$decrypted_file"
            rm -rf "$temp_dir"
            return 1
        fi
        cd - > /dev/null
    fi
    
    # Cleanup
    rm -f "$temp_file" "$decrypted_file"
    rm -rf "$temp_dir"
    
    # Update backup status
    update_backup_status "$backup_s3_key" "verified"
    
    log_info "Backup verification completed successfully"
    
    return 0
}

# Update backup status in metadata
update_backup_status() {
    local backup_s3_key="$1"
    local status="$2"
    local timestamp=$(date -Iseconds)
    
    local s3_bucket="${PRIMARY_BACKUP_BUCKET}"
    local metadata_key="metadata/$(basename "$backup_s3_key" .tar.gz.gpg).json"
    
    # Get existing metadata
    local temp_metadata="/tmp/metadata-update-$(date +%s).json"
    aws s3 cp "s3://${s3_bucket}/${metadata_key}" "$temp_metadata" \
        || {
            log_warn "Failed to get existing metadata"
            return 1
        }
    
    # Update status
    python3 -c "
import json
with open('$temp_metadata', 'r') as f:
    data = json.load(f)
data['verification_status'] = '$status'
data['verification_timestamp'] = '$timestamp'
with open('$temp_metadata', 'w') as f:
    json.dump(data, f, indent=2)
"
    
    # Upload updated metadata
    aws s3 cp "$temp_metadata" "s3://${s3_bucket}/${metadata_key}" \
        || log_warn "Failed to upload updated metadata"
    
    rm -f "$temp_metadata"
}

# Notification function
send_notification() {
    local event_type="$1"
    local backup_name="$2"
    local backup_category="$3"
    
    # Send to SNS
    if [[ -n "${SNS_TOPIC_ARN:-}" ]]; then
        local message="{
            \"event_type\": \"$event_type\",
            \"backup_name\": \"$backup_name\",
            \"backup_category\": \"$backup_category\",
            \"timestamp\": \"$(date -Iseconds)\",
            \"environment\": \"${ENVIRONMENT:-production}\"
        }"
        
        aws sns publish \
            --topic-arn "$SNS_TOPIC_ARN" \
            --message "$message" \
            --subject "BC/DR Backup Notification" \
            || log_warn "Failed to send SNS notification"
    fi
    
    # Send to Slack if webhook is configured
    if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
        local slack_color="good"
        case "$event_type" in
            *failure*|*error*)
                slack_color="danger"
                ;;
            *warning*)
                slack_color="warning"
                ;;
        esac
        
        local slack_payload="{
            \"text\": \"BC/DR Backup Update\",
            \"attachments\": [{
                \"color\": \"$slack_color\",
                \"title\": \"Backup Event: $event_type\",
                \"fields\": [
                    {\"title\": \"Backup Name\", \"value\": \"$backup_name\", \"short\": true},
                    {\"title\": \"Category\", \"value\": \"$backup_category\", \"short\": true},
                    {\"title\": \"Timestamp\", \"value\": \"$(date)\", \"short\": true}
                ]
            }]
        }"
        
        curl -X POST \
            -H 'Content-Type: application/json' \
            --data "$slack_payload" \
            "$SLACK_WEBHOOK_URL" \
            || log_warn "Failed to send Slack notification"
    fi
}

# Cleanup old backups based on retention policy
cleanup_old_backups() {
    log_info "Starting cleanup of old backups..."
    
    local retention_days="${BACKUP_RETENTION_DAYS:-365}"
    local cutoff_date=$(date -d "$retention_days days ago" +%Y%m%d)
    
    local s3_bucket="${PRIMARY_BACKUP_BUCKET}"
    
    # List and delete old backups
    aws s3api list-objects-v2 \
        --bucket "$s3_bucket" \
        --query "Contents[?LastModified<='$cutoff_date'].Key" \
        --output text | \
    while read -r key; do
        if [[ -n "$key" && "$key" != "None" ]]; then
            log_info "Deleting old backup: $key"
            aws s3 rm "s3://${s3_bucket}/${key}" \
                || log_warn "Failed to delete old backup: $key"
        fi
    done
    
    # Cleanup old metadata
    aws s3api list-objects-v2 \
        --bucket "$s3_bucket" \
        --prefix "metadata/" \
        --query "Contents[?LastModified<='$cutoff_date'].Key" \
        --output text | \
    while read -r key; do
        if [[ -n "$key" && "$key" != "None" ]]; then
            log_info "Deleting old metadata: $key"
            aws s3 rm "s3://${s3_bucket}/${key}" \
                || log_warn "Failed to delete old metadata: $key"
        fi
    done
    
    log_info "Cleanup of old backups completed"
}

# Main function
main() {
    local operation="${1:-incremental}"
    
    # Check if another instance is running
    if [[ -f "$PID_FILE" ]]; then
        local old_pid=$(cat "$PID_FILE")
        if kill -0 "$old_pid" 2>/dev/null; then
            log_error "Another backup process is already running (PID: $old_pid)"
            exit 1
        fi
    fi
    
    # Write current PID
    echo $$ > "$PID_FILE"
    
    # Setup signal handlers
    trap 'rm -f "$PID_FILE"; exit' EXIT
    trap 'log_error "Backup process interrupted"; rm -f "$PID_FILE"; exit 130' INT TERM
    
    # Load configuration
    load_config
    
    log_info "Starting BC/DR backup system - Operation: $operation"
    
    case "$operation" in
        "incremental")
            backup_database "incremental" || exit 1
            ;;
        "full")
            backup_database "full" || exit 1
            ;;
        "configuration")
            backup_configuration || exit 1
            ;;
        "application-data")
            backup_application_data || exit 1
            ;;
        "verify")
            local backup_s3_key="${2:-}"
            if [[ -z "$backup_s3_key" ]]; then
                log_error "Backup S3 key required for verification"
                exit 1
            fi
            verify_backup "$backup_s3_key" || exit 1
            ;;
        "cleanup")
            cleanup_old_backups
            ;;
        "all")
            backup_database "incremental" || exit 1
            backup_configuration || exit 1
            backup_application_data || exit 1
            ;;
        *)
            echo "Usage: $0 {incremental|full|configuration|application-data|verify|cleanup|all}"
            echo "  incremental     - Run incremental database backup"
            echo "  full           - Run full database backup"
            echo "  configuration  - Backup configuration"
            echo "  application-data - Backup application data"
            echo "  verify <s3_key> - Verify a specific backup"
            echo "  cleanup        - Clean up old backups"
            echo "  all            - Run all backup types"
            exit 1
            ;;
    esac
    
    log_info "BC/DR backup system completed successfully"
}

# Check dependencies
check_dependencies() {
    local missing_deps=()
    
    for cmd in aws pg_dump pg_basebackup redis-cli; do
        if ! command -v "$cmd" &> /dev/null; then
            missing_deps+=("$cmd")
        fi
    done
    
    if [[ ${#missing_deps[@]} -gt 0 ]]; then
        log_error "Missing dependencies: ${missing_deps[*]}"
        exit 1
    fi
}

# Create log directory
mkdir -p "$(dirname "$LOG_FILE")"

# Check if running as root for certain operations
if [[ $EUID -eq 0 ]] && [[ "${operation:-}" != "verify" ]]; then
    log_warn "Running as root. Some operations may require specific permissions."
fi

# Run main function
main "$@"