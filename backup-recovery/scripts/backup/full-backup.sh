#!/bin/bash
#
# Full Database Backup Script
# Performs a complete PostgreSQL backup and stores it in S3
# Scheduled: Daily at 2 AM UTC
#
set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_TYPE="full"

# Load environment variables
if [ -f "$CONFIG_FILE" ]; then
    set -a
    source "$CONFIG_FILE"
    set +a
fi

# Required environment variables
REQUIRED_VARS=(
    "RDS_ENDPOINT"
    "RDS_PORT"
    "RDS_DB_NAME"
    "RDS_USERNAME"
    "S3_BACKUP_BUCKET"
    "KMS_BACKUP_KEY_ID"
    "TABLE_BACKUP_METADATA"
)

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var:-}" ]; then
        echo "ERROR: Required environment variable $var is not set"
        exit 1
    fi
done

# Get database password from AWS Secrets Manager or environment
if [ -z "${RDS_PASSWORD:-}" ]; then
    RDS_PASSWORD=$(aws secretsmanager get-secret-value \
        --secret-id "parts-finder/rds/password" \
        --query SecretString \
        --output text 2>/dev/null | jq -r '.password')
fi

# Backup file paths
BACKUP_DIR="/tmp/backups"
BACKUP_FILE="${BACKUP_DIR}/${RDS_DB_NAME}_full_${TIMESTAMP}.sql.gz.enc"
BACKUP_METADATA_FILE="${BACKUP_DIR}/${RDS_DB_NAME}_full_${TIMESTAMP}.metadata.json"

# S3 paths
S3_FULL_PATH="s3://${S3_BACKUP_BUCKET}/full/"
S3_METADATA_PATH="s3://${S3_BACKUP_BUCKET}/metadata/"

# Initialize
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting full backup of ${RDS_DB_NAME}"
START_TIME=$(date +%s)

# Create backup directory
mkdir -p "${BACKUP_DIR}"

# Generate backup ID
BACKUP_ID="BACKUP-FULL-${TIMESTAMP}-$(head -c 4 /dev/urandom | xxd -p)"

# Initialize backup metadata
INITIAL_METADATA=$(cat <<EOF
{
    "backup_id": "${BACKUP_ID}",
    "backup_type": "${BACKUP_TYPE}",
    "database_name": "${RDS_DB_NAME}",
    "start_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "status": "in_progress",
    "s3_location": "${S3_FULL_PATH}${BACKUP_ID}.sql.gz.enc"
}
EOF
)

# Insert initial backup record
INSERT_SQL="INSERT INTO ${TABLE_BACKUP_METADATA} (backup_id, backup_type, database_name, start_time, status, s3_location, metadata) 
VALUES ('${BACKUP_ID}', '${BACKUP_TYPE}', '${RDS_DB_NAME}', CURRENT_TIMESTAMP, 'in_progress', '${S3_FULL_PATH}${BACKUP_ID}.sql.gz.enc', '${INITIAL_METADATA}')"

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "${INSERT_SQL}" 2>/dev/null || echo "Warning: Could not insert backup metadata to database"

# Get current database size
DB_SIZE_BEFORE=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT pg_database_size('${RDS_DB_NAME}')" 2>/dev/null | tr -d ' ')

# Perform the backup with compression and encryption
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Creating backup file..."
pg_dump -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -Fc \
    -Z 9 \
    2>/dev/null | \
openssl enc -aes-256-cbc \
    -salt \
    -pbkdf2 \
    -pass pass:"${KMS_BACKUP_KEY_ID}" \
    -out "${BACKUP_FILE}" 2>/dev/null

# Calculate checksums
MD5_CHECKSUM=$(md5sum "${BACKUP_FILE}" | cut -d' ' -f1)
SHA256_CHECKSUM=$(sha256sum "${BACKUP_FILE}" | cut -d' ' -f1)

# Get file size
BACKUP_SIZE=$(stat -f%z "${BACKUP_FILE}" 2>/dev/null || stat -c%s "${BACKUP_FILE}")
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

# Upload to S3
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Uploading backup to S3..."
aws s3 cp "${BACKUP_FILE}" "${S3_FULL_PATH}${BACKUP_ID}.sql.gz.enc" \
    --storage-class STANDARD_IA \
    --metadata "backup-id=${BACKUP_ID},backup-type=${BACKUP_TYPE},md5-checksum=${MD5_CHECKSUM},sha256-checksum=${SHA256_CHECKSUM},created-at=$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    2>/dev/null

# Write metadata file
METADATA_JSON=$(cat <<EOF
{
    "backup_id": "${BACKUP_ID}",
    "backup_type": "${BACKUP_TYPE}",
    "database_name": "${RDS_DB_NAME}",
    "database_size_bytes": ${DB_SIZE_BEFORE:-0},
    "backup_size_bytes": ${BACKUP_SIZE},
    "compression_ratio": $(echo "scale=2; ${BACKUP_SIZE}/${DB_SIZE_BEFORE:-1} * 100" | bc 2>/dev/null || echo "N/A"),
    "start_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ -d "@${START_TIME}")",
    "end_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ -d "@${END_TIME}")",
    "duration_seconds": ${DURATION},
    "status": "success",
    "s3_location": "${S3_FULL_PATH}${BACKUP_ID}.sql.gz.enc",
    "md5_checksum": "${MD5_CHECKSUM}",
    "sha256_checksum": "${SHA256_CHECKSUM}",
    "encryption_algorithm": "aes-256-cbc",
    "retention_days": ${BACKUP_RETENTION_DAYS:-30},
    "restoration_test_status": "pending"
}
EOF
)

echo "${METADATA_JSON}" > "${BACKUP_METADATA_FILE}"
aws s3 cp "${BACKUP_METADATA_FILE}" "${S3_METADATA_PATH}${BACKUP_ID}.json" 2>/dev/null

# Update backup record in database
UPDATE_SQL="UPDATE ${TABLE_BACKUP_METADATA} 
SET 
    status = 'success',
    end_time = CURRENT_TIMESTAMP,
    duration_seconds = ${DURATION},
    backup_size_bytes = ${BACKUP_SIZE},
    database_size_bytes = ${DB_SIZE_BEFORE:-0},
    md5_checksum = '${MD5_CHECKSUM}',
    sha256_checksum = '${SHA256_CHECKSUM}',
    restoration_test_status = 'pending'
WHERE backup_id = '${BACKUP_ID}'"

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "${UPDATE_SQL}" 2>/dev/null

# Cleanup local files
rm -f "${BACKUP_FILE}" "${BACKUP_METADATA_FILE}"

# Send success notification
if [ "${ALERT_BACKUP_FAILURE:-true}" = "true" ]; then
    aws sns publish \
        --topic-arn "arn:aws:sns:${AWS_REGION:-us-east-1}:${AWS_ACCOUNT_ID:-123456789}:backup-notifications" \
        --subject "Backup Completed Successfully" \
        --message "Full backup completed successfully.
Backup ID: ${BACKUP_ID}
Database: ${RDS_DB_NAME}
Size: ${BACKUP_SIZE} bytes
Duration: ${DURATION} seconds
S3 Location: ${S3_FULL_PATH}${BACKUP_ID}.sql.gz.enc" 2>/dev/null || true
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Full backup completed successfully"
echo "  Backup ID: ${BACKUP_ID}"
echo "  Size: ${BACKUP_SIZE} bytes"
echo "  Duration: ${DURATION} seconds"
echo "  S3 Location: ${S3_FULL_PATH}${BACKUP_ID}.sql.gz.enc"

exit 0
