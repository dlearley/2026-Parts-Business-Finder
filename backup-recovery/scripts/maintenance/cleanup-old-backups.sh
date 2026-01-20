#!/bin/bash
#
# Maintenance Script for cleaning up old backups
# Runs daily at 3 AM UTC
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

# Load environment variables
if [ -f "$CONFIG_FILE" ]; then
    set -a
    source "$CONFIG_FILE"
    set +a
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting backup cleanup..."

# Cleanup expired full backups (older than 30 days)
echo "[1/4] Cleaning up expired full backups..."
EXPIRED_FULL=$(aws s3 ls "${S3_BACKUP_BUCKET}/full/" | \
    while read -r line; do
        DATE=$(echo "$line" | awk '{print $1}')
        FILE=$(echo "$line" | awk '{print $4}')
        FILE_DATE=$(date -d "${DATE}" +%s 2>/dev/null || echo "0")
        NOW=$(date +%s)
        DAYS=$(( (NOW - FILE_DATE) / 86400 ))
        if [ "$DAYS" -gt "${BACKUP_RETENTION_DAYS:-30}" ]; then
            echo "$FILE"
        fi
    done)

if [ -n "${EXPIRED_FULL}" ]; then
    echo "$EXPIRED_FULL" | while read -r file; do
        aws s3 rm "${S3_BACKUP_BUCKET}/full/${file}" 2>/dev/null
        echo "  Deleted: $file"
    done
    echo "  Cleaned $(echo "$EXPIRED_FULL" | wc -l) expired full backups"
else
    echo "  No expired full backups found"
fi

# Cleanup expired incremental backups (older than 7 days)
echo "[2/4] Cleaning up expired incremental backups..."
EXPIRED_INCR=$(aws s3 ls "${S3_BACKUP_BUCKET}/incremental/" | \
    while read -r line; do
        DATE=$(echo "$line" | awk '{print $1}')
        FILE=$(echo "$line" | awk '{print $4}')
        FILE_DATE=$(date -d "${DATE}" +%s 2>/dev/null || echo "0")
        NOW=$(date +%s)
        DAYS=$(( (NOW - FILE_DATE) / 86400 ))
        if [ "$DAYS" -gt 7 ]; then
            echo "$FILE"
        fi
    done)

if [ -n "${EXPIRED_INCR}" ]; then
    echo "$EXPIRED_INCR" | while read -r file; do
        aws s3 rm "${S3_BACKUP_BUCKET}/incremental/${file}" 2>/dev/null
    done
    echo "  Cleaned $(echo "$EXPIRED_INCR" | wc -l) expired incremental backups"
else
    echo "  No expired incremental backups found"
fi

# Cleanup expired WAL archives (older than 7 days)
echo "[3/4] Cleaning up expired WAL archives..."
EXPIRED_WAL=$(aws s3 ls "${S3_BACKUP_BUCKET}/wal/" | \
    while read -r line; do
        DATE=$(echo "$line" | awk '{print $1}')
        FILE=$(echo "$line" | awk '{print $4}')
        FILE_DATE=$(date -d "${DATE}" +%s 2>/dev/null || echo "0")
        NOW=$(date +%s)
        DAYS=$(( (NOW - FILE_DATE) / 86400 ))
        if [ "$DAYS" -gt 7 ]; then
            echo "$FILE"
        fi
    done)

if [ -n "${EXPIRED_WAL}" ]; then
    echo "$EXPIRED_WAL" | while read -r file; do
        aws s3 rm "${S3_BACKUP_BUCKET}/wal/${file}" 2>/dev/null
    done
    echo "  Cleaned $(echo "$EXPIRED_WAL" | wc -l) expired WAL archives"
else
    echo "  No expired WAL archives found"
fi

# Cleanup old database records
echo "[4/4] Cleaning up database records..."
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "
    DELETE FROM backup_metadata 
    WHERE created_at < NOW() - INTERVAL '90 days'
      AND status = 'success'
      AND backup_type != 'full';
    " 2>/dev/null

DELETED_COUNT=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT ROW_COUNT()" 2>/dev/null | tr -d ' ')

echo "  Cleaned ${DELETED_COUNT:-0} database records"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup cleanup complete!"

# Send cleanup report
REPORT=$(cat <<EOF
Backup Cleanup Report
Generated: $(date '+%Y-%m-%d %H:%M:%S')

Full Backups Cleaned: $(echo "$EXPIRED_FULL" | wc -l)
Incremental Backups Cleaned: $(echo "$EXPIRED_INCR" | wc -l)
WAL Archives Cleaned: $(echo "$EXPIRED_WAL" | wc -l)
Database Records Cleaned: ${DELETED_COUNT:-0}
EOF
)

echo "${REPORT}"
