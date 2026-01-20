#!/bin/bash
#
# Restore from Backup Script
# Restores a database from a specific backup
# Usage: ./restore-from-backup.sh --backup-id <backup_id> [--target-database <db_name>]
#
set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

# Parse arguments
BACKUP_ID=""
TARGET_DATABASE=""
DRY_RUN=false
while [[ $# -gt 0 ]]; do
    case $1 in
        --backup-id)
            BACKUP_ID="$2"
            shift 2
            ;;
        --target-database)
            TARGET_DATABASE="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 --backup-id <backup_id> [--target-database <db_name>] [--dry-run]"
            echo ""
            echo "Arguments:"
            echo "  --backup-id       ID of the backup to restore"
            echo "  --target-database Target database name (default: <original_db>_restore)"
            echo "  --dry-run         Show what would be done without executing"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required arguments
if [ -z "${BACKUP_ID}" ]; then
    echo "ERROR: --backup-id is required"
    echo "Usage: $0 --backup-id <backup_id> [--target-database <db_name>]"
    exit 1
fi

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
    "TABLE_RECOVERY_PROCEDURES"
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

# Set defaults
if [ -z "${TARGET_DATABASE}" ]; then
    TARGET_DATABASE="${RDS_DB_NAME}_restore"
fi

# Recovery paths
RESTORE_DIR="/tmp/backup-restore"
EXECUTION_ID="RESTORE-$(date +%Y%m%d_%H%M%S)-$(head -c 6 /dev/urandom | xxd -p)"

echo "========================================"
echo "Restore from Backup"
echo "========================================"
echo "  Backup ID: ${BACKUP_ID}"
echo "  Target Database: ${TARGET_DATABASE}"
echo "  Execution ID: ${EXECUTION_ID}"
echo "  Dry Run: ${DRY_RUN}"
echo "========================================"

START_TIME=$(date +%s)

# Create restore directory
mkdir -p "${RESTORE_DIR}"

# Insert recovery procedure record
INSERT_PROCEDURE="INSERT INTO ${TABLE_RECOVERY_PROCEDURES}
    (procedure_name, procedure_category, execution_id, execution_date, initiated_by_type,
     target_component, target_database, related_backup_id,
     procedure_start_time, status, steps_planned)
VALUES 
    ('Restore from Backup', 'backup_restore', '${EXECUTION_ID}', CURRENT_TIMESTAMP, 'manual',
     'database', '${TARGET_DATABASE}', '${BACKUP_ID}',
     CURRENT_TIMESTAMP, 'initiated',
     '[\"verify_backup\", \"download_backup\", \"decrypt_backup\", \"create_database\", \"restore_data\", \"validate_restore\"]')"

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "${INSERT_PROCEDURE}" 2>/dev/null || echo "Warning: Could not insert recovery procedure record"

# Step 1: Verify backup exists and is valid
echo ""
echo "[Step 1] Verifying backup..."
STEP1_START=$(date +%s)

BACKUP_INFO=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT backup_id, backup_type, s3_location, md5_checksum, status, end_time, backup_size_bytes
            FROM ${TABLE_BACKUP_METADATA} 
            WHERE backup_id = '${BACKUP_ID}'" 2>/dev/null)

if [ -z "${BACKUP_INFO}" ]; then
    echo "ERROR: Backup ${BACKUP_ID} not found"
    exit 1
fi

BACKUP_STATUS=$(echo "${BACKUP_INFO}" | cut -d'|' -f5 | tr -d ' ')
BACKUP_S3=$(echo "${BACKUP_INFO}" | cut -d'|' -f3 | tr -d ' ')
EXPECTED_MD5=$(echo "${BACKUP_INFO}" | cut -d'|' -f4 | tr -d ' ')
BACKUP_SIZE=$(echo "${BACKUP_INFO}" | cut -d'|' -f7 | tr -d ' ')
BACKUP_TYPE=$(echo "${BACKUP_INFO}" | cut -d'|' -f2 | tr -d ' ')

echo "  Backup ID: ${BACKUP_ID}"
echo "  Backup Type: ${BACKUP_TYPE}"
echo "  Status: ${BACKUP_STATUS}"
echo "  S3 Location: ${BACKUP_S3}"
echo "  Size: ${BACKUP_SIZE} bytes"

if [ "${BACKUP_STATUS}" != "success" ]; then
    echo "WARNING: Backup status is '${BACKUP_STATUS}'. Restore may fail."
fi

# Update procedure
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET steps_executed = array_append(steps_executed, 'verify_backup'),
            current_step = 1
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

STEP1_END=$(date +%s)
STEP1_DURATION=$((STEP1_END - STEP1_START))

if [ "${DRY_RUN}" = true ]; then
    echo "  [DRY RUN] Would proceed with restore from backup ${BACKUP_ID}"
    exit 0
fi

# Step 2: Download backup from S3
echo ""
echo "[Step 2] Downloading backup from S3..."
STEP2_START=$(date +%s)

BACKUP_FILE="${RESTORE_DIR}/${BACKUP_ID}.sql.gz.enc"
aws s3 cp "${BACKUP_S3}" "${BACKUP_FILE}" 2>/dev/null

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "ERROR: Failed to download backup from S3"
    exit 1
fi

DOWNLOADED_SIZE=$(stat -f%z "${BACKUP_FILE}" 2>/dev/null || stat -c%s "${BACKUP_FILE}")
echo "  Downloaded: ${DOWNLOADED_SIZE} bytes"

# Verify file size matches
if [ "${DOWNLOADED_SIZE}" -ne "${BACKUP_SIZE}" ]; then
    echo "WARNING: Downloaded file size (${DOWNLOADED_SIZE}) differs from metadata (${BACKUP_SIZE})"
fi

# Update procedure
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET steps_executed = array_append(steps_executed, 'download_backup'),
            current_step = 2,
            metadata = jsonb_set(metadata, '{downloaded_size}', '${DOWNLOADED_SIZE}')
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

STEP2_END=$(date +%s)
STEP2_DURATION=$((STEP2_END - STEP2_START))

# Step 3: Decrypt backup
echo ""
echo "[Step 3] Decrypting backup..."
STEP3_START=$(date +%s)

DECRYPTED_FILE="${RESTORE_DIR}/${BACKUP_ID}.sql.gz"
openssl enc -aes-256-cbc -d \
    -pbkdf2 \
    -pass pass:"${KMS_BACKUP_KEY_ID:-default}" \
    -in "${BACKUP_FILE}" \
    -out "${DECRYPTED_FILE}" 2>/dev/null

if [ ! -f "${DECRYPTED_FILE}" ]; then
    echo "ERROR: Failed to decrypt backup (check encryption key)"
    exit 1
fi

echo "  Decryption: OK"

# Update procedure
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET steps_executed = array_append(steps_executed, 'decrypt_backup'),
            current_step = 3
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

STEP3_END=$(date +%s)
STEP3_DURATION=$((STEP3_END - STEP3_START))

# Step 4: Create target database
echo ""
echo "[Step 4] Creating target database..."
STEP4_START=$(date +%s)

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "DROP DATABASE IF EXISTS ${TARGET_DATABASE}" 2>/dev/null

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "CREATE DATABASE ${TARGET_DATABASE}" 2>/dev/null

echo "  Database created: ${TARGET_DATABASE}"

# Update procedure
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET steps_executed = array_append(steps_executed, 'create_database'),
            current_step = 4
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

STEP4_END=$(date +%s)
STEP4_DURATION=$((STEP4_END - STEP4_START))

# Step 5: Restore data
echo ""
echo "[Step 5] Restoring data..."
STEP5_START=$(date +%s)

# Determine restore method based on backup type
if [ "${BACKUP_TYPE}" = "custom" ] || echo "${BACKUP_S3}" | grep -q "\.dump$\|\.dump\.enc$"; then
    # Use pg_restore for custom format backups
    echo "  Using pg_restore for custom format backup..."
    RESTORE_START=$(date +%s)
    pg_restore -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${TARGET_DATABASE}" \
        -j 4 \
        "${DECRYPTED_FILE}" 2>/dev/null
    RESTORE_END=$(date +%s)
else
    # Use psql for plain SQL backups
    echo "  Using psql for plain SQL backup..."
    RESTORE_START=$(date +%s)
    gunzip -c "${DECRYPTED_FILE}" | \
        psql -h "${RDS_ENDPOINT}" \
            -p "${RDS_PORT}" \
            -U "${RDS_USERNAME}" \
            -d "${TARGET_DATABASE}" 2>/dev/null
    RESTORE_END=$(date +%s)
fi

RESTORE_DURATION=$((RESTORE_END - RESTORE_START))
echo "  Restore completed in ${RESTORE_DURATION} seconds"

# Update procedure
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET steps_executed = array_append(steps_executed, 'restore_data'),
            current_step = 5,
            metadata = jsonb_set(metadata, '{restore_duration_seconds}', '${RESTORE_DURATION}')
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

STEP5_END=$(date +%s)
STEP5_DURATION=$((STEP5_END - STEP5_START))

# Step 6: Validate restore
echo ""
echo "[Step 6] Validating restore..."
STEP6_START=$(date +%s)

# Verify database is accessible
DB_ACCESSIBLE=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${TARGET_DATABASE}" \
    -t -c "SELECT 1" 2>/dev/null | tr -d ' ')

if [ "${DB_ACCESSIBLE}" = "1" ]; then
    echo "  Database accessibility: OK"
    VALIDATION_PASSED=true
    
    # Get table count
    TABLE_COUNT=$(PGPASSWORD="${RDS_PASSWORD}" psql \
        -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${TARGET_DATABASE}" \
        -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public'" 2>/dev/null | tr -d ' ')
    echo "  Tables restored: ${TABLE_COUNT}"
    
    # Get row count from first table (if any)
    FIRST_TABLE=$(PGPASSWORD="${RDS_PASSWORD}" psql \
        -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${TARGET_DATABASE}" \
        -t -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name LIMIT 1" 2>/dev/null | tr -d ' ')
    
    if [ -n "${FIRST_TABLE}" ]; then
        ROW_COUNT=$(PGPASSWORD="${RDS_PASSWORD}" psql \
            -h "${RDS_ENDPOINT}" \
            -p "${RDS_PORT}" \
            -U "${RDS_USERNAME}" \
            -d "${TARGET_DATABASE}" \
            -t -c "SELECT COUNT(*) FROM public.${FIRST_TABLE}" 2>/dev/null | tr -d ' ')
        echo "  Sample table (${FIRST_TABLE}) rows: ${ROW_COUNT}"
    fi
else
    echo "  Database accessibility: FAILED"
    VALIDATION_PASSED=false
fi

# Update procedure with validation
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET steps_executed = array_append(steps_executed, 'validate_restore'),
            current_step = 6,
            validation_status = '$( [ "${VALIDATION_PASSED}" = true ] && echo "passed" || echo "failed" )',
            data_integrity_check = ${VALIDATION_PASSED},
            data_integrity_result = '$( [ "${VALIDATION_PASSED}" = true ] && echo "passed" || echo "failed" )',
            restored_records_count = 0
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

STEP6_END=$(date +%s)
STEP6_DURATION=$((STEP6_END - STEP6_START))

# Complete the procedure
END_TIME=$(date +%s)
TOTAL_DURATION=$((END_TIME - START_TIME))

# Update final procedure status
FINAL_STATUS=$( [ "${VALIDATION_PASSED}" = true ] && echo "success" || echo "partial" )

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_RECOVERY_PROCEDURES}
        SET 
            procedure_end_time = CURRENT_TIMESTAMP,
            duration_seconds = ${TOTAL_DURATION},
            status = '${FINAL_STATUS}',
            validation_status = '$( [ "${VALIDATION_PASSED}" = true ] && echo "passed" || echo "failed" )',
            validation_duration_seconds = ${STEP6_DURATION},
            output_database = '${TARGET_DATABASE}',
            notes = 'Restore completed from backup ${BACKUP_ID} with ${FINAL_STATUS} status'
        WHERE execution_id = '${EXECUTION_ID}'" 2>/dev/null

# Cleanup
rm -f "${BACKUP_FILE}" "${DECRYPTED_FILE}"
rmdir "${RESTORE_DIR}" 2>/dev/null || true

echo ""
echo "========================================"
echo "Restore Complete"
echo "========================================"
echo "  Execution ID: ${EXECUTION_ID}"
echo "  Backup ID: ${BACKUP_ID}"
echo "  Target Database: ${TARGET_DATABASE}"
echo "  Total Duration: ${TOTAL_DURATION} seconds"
echo "  Status: ${FINAL_STATUS}"
echo "  Validation: $( [ "${VALIDATION_PASSED}" = true ] && echo "PASSED" || echo "FAILED" )"
echo "========================================"

if [ "${VALIDATION_PASSED}" = false ]; then
    exit 1
fi

exit 0
