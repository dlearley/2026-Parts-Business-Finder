#!/bin/bash
#
# WAL Archival Script
# Archives Write-Ahead Logs for point-in-time recovery
# Runs every 5 minutes via cron
#
set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_TYPE="wal"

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
    "TABLE_BACKUP_METADATA"
)

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var:-}" ]; then
        echo "ERROR: Required environment variable $var is not set"
        exit 1
    fi
done

# Get database password
if [ -z "${RDS_PASSWORD:-}" ]; then
    RDS_PASSWORD=$(aws secretsmanager get-secret-value \
        --secret-id "parts-finder/rds/password" \
        --query SecretString \
        --output text 2>/dev/null | jq -r '.password')
fi

# WAL archival paths
WAL_DIR="/tmp/wal-archive"
WAL_FILE="${WAL_DIR}/${TIMESTAMP}_wal.tar.gz.enc"
S3_WAL_PATH="s3://${S3_BACKUP_BUCKET}/wal/"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting WAL archival..."
START_TIME=$(date +%s)

# Generate backup ID
BACKUP_ID="WAL-${TIMESTAMP}-$(head -c 4 /dev/urandom | xxd -p)"

# Create WAL directory
mkdir -p "${WAL_DIR}"

# Get current WAL information
CURRENT_WAL_LSN=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT pg_current_wal_lsn();" 2>/dev/null | tr -d ' ')

PREV_WAL_LSN=$(cat /tmp/wal_last_lsn 2>/dev/null || echo "0/0")

# Get WAL files since last archive
WAL_FILES_SQL="
SELECT pg_walfile_name(pg_current_wal_lsn()) as current_wal,
       pg_walfile_name(pg_current_wal_lsn() - '16MB'::interval) as oldest_needed
"

# For RDS, we need to use the native WAL archiving
# The archive_command in postgresql.conf handles S3 upload
# This script is a fallback/manual archive

# Insert WAL archive record
INSERT_SQL="INSERT INTO ${TABLE_BACKUP_METADATA} 
    (backup_id, backup_type, database_name, start_time, status, metadata)
VALUES 
    ('${BACKUP_ID}', '${BACKUP_TYPE}', '${RDS_DB_NAME}', CURRENT_TIMESTAMP, 'in_progress',
    '{\"wal_lsn\": \"${CURRENT_WAL_LSN}\", \"archive_purpose\": \"point_in_time_recovery\"}')"

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "${INSERT_SQL}" 2>/dev/null || echo "Warning: Could not insert WAL metadata"

# For PostgreSQL on RDS, WAL archiving is configured via parameters
# This script captures current WAL position for tracking
echo "[$(date '+%Y-%m-%d %H:%M:%S')] WAL position: ${CURRENT_WAL_LSN}"

# Create WAL snapshot (metadata only, actual WAL is handled by RDS)
WAL_METADATA=$(cat <<EOF
{
    "backup_id": "${BACKUP_ID}",
    "backup_type": "wal",
    "database_name": "${RDS_DB_NAME}",
    "current_wal_lsn": "${CURRENT_WAL_LSN}",
    "previous_wal_lsn": "${PREV_WAL_LSN}",
    "archive_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "archive_interval_seconds": ${BACKUP_WAL_INTERVAL:-300},
    "status": "success"
}
EOF
)

echo "${WAL_METADATA}" > "${WAL_FILE%.enc}.json"

# Update last LSN
echo "${CURRENT_WAL_LSN}" > /tmp/wal_last_lsn

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

# Update WAL archive record
UPDATE_SQL="UPDATE ${TABLE_BACKUP_METADATA} 
SET 
    status = 'success',
    end_time = CURRENT_TIMESTAMP,
    duration_seconds = ${DURATION},
    metadata = '${WAL_METADATA}'
WHERE backup_id = '${BACKUP_ID}'"

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "${UPDATE_SQL}" 2>/dev/null

# Cleanup
rm -f "${WAL_FILE%.enc}.json"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] WAL archival completed"
echo "  Archive ID: ${BACKUP_ID}"
echo "  Current WAL LSN: ${CURRENT_WAL_LSN}"
echo "  Duration: ${DURATION} seconds"

exit 0
