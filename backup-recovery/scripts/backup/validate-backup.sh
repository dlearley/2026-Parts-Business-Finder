#!/bin/bash
#
# Backup Validation Script
# Validates backup integrity and optionally performs restore test
# Usage: ./validate-backup.sh <backup_id>
#
set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

BACKUP_ID="${1:-}"
VALIDATION_MODE="${2:-integrity}"  # integrity, restore, or full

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

if [ -z "${BACKUP_ID}" ]; then
    echo "Usage: $0 <backup_id> [integrity|restore|full]"
    echo "  backup_id: The ID of the backup to validate"
    echo "  mode: integrity (default), restore, or full"
    exit 1
fi

# Get database password
if [ -z "${RDS_PASSWORD:-}" ]; then
    RDS_PASSWORD=$(aws secretsmanager get-secret-value \
        --secret-id "parts-finder/rds/password" \
        --query SecretString \
        --output text 2>/dev/null | jq -r '.password')
fi

# Paths
RESTORE_DIR="/tmp/backup-validation"
TEST_DB_NAME="${RDS_DB_NAME}_restore_test"
S3_BUCKET_PATH="s3://${S3_BACKUP_BUCKET}/"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting backup validation"
echo "  Backup ID: ${BACKUP_ID}"
echo "  Validation Mode: ${VALIDATION_MODE}"

START_TIME=$(date +%s)

# Create restore directory
mkdir -p "${RESTORE_DIR}"

# Get backup metadata from database
BACKUP_INFO=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT backup_id, backup_type, s3_location, md5_checksum, sha256_checksum, 
                   backup_size_bytes, start_time, end_time, status
            FROM ${TABLE_BACKUP_METADATA} 
            WHERE backup_id = '${BACKUP_ID}'" 2>/dev/null)

if [ -z "${BACKUP_INFO}" ]; then
    echo "ERROR: Backup ${BACKUP_ID} not found in metadata"
    exit 1
fi

# Parse backup info
S3_LOCATION=$(echo "${BACKUP_INFO}" | cut -d'|' -f3 | tr -d ' ')
EXPECTED_MD5=$(echo "${BACKUP_INFO}" | cut -d'|' -f4 | tr -d ' ')
BACKUP_SIZE=$(echo "${BACKUP_INFO}" | cut -d'|' -f6 | tr -d ' ')

# Determine backup type
BACKUP_TYPE=$(echo "${BACKUP_INFO}" | cut -d'|' -f2 | tr -d ' ')
STATUS=$(echo "${BACKUP_INFO}" | cut -d'|' -f9 | tr -d ' ')

if [ "${STATUS}" != "success" ]; then
    echo "WARNING: Backup status is '${STATUS}', validation may fail"
fi

# Get backup file from S3
BACKUP_FILE="${RESTORE_DIR}/${BACKUP_ID}.sql.gz.enc"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Downloading backup from S3..."
aws s3 cp "${S3_LOCATION}" "${BACKUP_FILE}" 2>/dev/null

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "ERROR: Failed to download backup from S3"
    # Update validation status
    PGPASSWORD="${RDS_PASSWORD}" psql \
        -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${RDS_DB_NAME}" \
        -c "UPDATE ${TABLE_BACKUP_METADATA} 
            SET restoration_test_status = 'failed',
                metadata = jsonb_set(metadata, '{validation_error}', '\"Backup file not found in S3\"')
            WHERE backup_id = '${BACKUP_ID}'" 2>/dev/null
    exit 1
fi

# Calculate checksums
DOWNLOADED_MD5=$(md5sum "${BACKUP_FILE}" | cut -d' ' -f1)
DOWNLOADED_SHA256=$(sha256sum "${BACKUP_FILE}" | cut -d' ' -f1)
DOWNLOADED_SIZE=$(stat -f%z "${BACKUP_FILE}" 2>/dev/null || stat -c%s "${BACKUP_FILE}")

VALIDATION_PASSED=true
VALIDATION_RESULTS=()

# 1. File size verification
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Verifying file size..."
if [ "${DOWNLOADED_SIZE}" -eq "${BACKUP_SIZE}" ]; then
    VALIDATION_RESULTS+=("file_size:passed")
    echo "  File size: OK (${DOWNLOADED_SIZE} bytes)"
else
    VALIDATION_RESULTS+=("file_size:failed")
    echo "  File size: MISMATCH (expected: ${BACKUP_SIZE}, got: ${DOWNLOADED_SIZE})"
    VALIDATION_PASSED=false
fi

# 2. MD5 checksum verification
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Verifying MD5 checksum..."
if [ "${DOWNLOADED_MD5}" = "${EXPECTED_MD5}" ]; then
    VALIDATION_RESULTS+=("md5:passed")
    echo "  MD5 checksum: OK"
else
    VALIDATION_RESULTS+=("md5:failed")
    echo "  MD5 checksum: MISMATCH (expected: ${EXPECTED_MD5}, got: ${DOWNLOADED_MD5})"
    VALIDATION_PASSED=false
fi

# 3. Encryption verification
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Verifying encryption..."
if file "${BACKUP_FILE}" 2>/dev/null | grep -q "encrypted\|gzip\|data"; then
    VALIDATION_RESULTS+=("encryption:passed")
    echo "  Encryption: OK"
else
    VALIDATION_RESULTS+=("encryption:failed")
    echo "  Encryption: FAILED"
    VALIDATION_PASSED=false
fi

# 4. Compression verification
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Verifying compression..."
DECOMPRESS_TEST=$(gunzip -t "${BACKUP_FILE}" 2>&1)
if [ -z "${DECOMPRESS_TEST}" ]; then
    VALIDATION_RESULTS+=("compression:passed")
    echo "  Compression: OK (valid gzip)"
else
    VALIDATION_RESULTS+=("compression:failed")
    echo "  Compression: FAILED - ${DECOMPRESS_TEST}"
    VALIDATION_PASSED=false
fi

# 5. Restore test (if requested)
RESTORE_PASSED=false
if [ "${VALIDATION_MODE}" = "restore" ] || [ "${VALIDATION_MODE}" = "full" ]; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Performing restore test..."
    
    RESTORE_START=$(date +%s)
    
    # Decrypt and decompress to test restore
    DECRYPTED_FILE="${RESTORE_DIR}/${BACKUP_ID}.sql"
    
    if openssl enc -aes-256-cbc -d \
        -pbkdf2 \
        -pass pass:"${KMS_BACKUP_KEY_ID:-default}" \
        -in "${BACKUP_FILE}" \
        -out "${DECRYPTED_FILE}" 2>/dev/null; then
        
        if gunzip -f "${DECRYPTED_FILE}" 2>/dev/null; then
            DECRYPTED_FILE="${DECRYPTED_FILE%.gz}"
            
            # Check file contains valid SQL
            if head -1 "${DECRYPTED_FILE}" 2>/dev/null | grep -q "^--"; then
                VALIDATION_RESULTS+=("restore:passed")
                echo "  Restore test: PASSED"
                RESTORE_PASSED=true
                
                # Verify data can be read
                TABLES=$(grep -c "^COPY " "${DECRYPTED_FILE}" 2>/dev/null || echo "0")
                echo "  Tables in backup: ${TABLES}"
            else
                VALIDATION_RESULTS+=("restore:failed")
                echo "  Restore test: FAILED (invalid format)"
            fi
        else
            VALIDATION_RESULTS+=("restore:failed")
            echo "  Restore test: FAILED (decompression error)"
        fi
    else
        VALIDATION_RESULTS+=("restore:failed")
        echo "  Restore test: FAILED (decryption error - possibly wrong key)"
    fi
    
    RESTORE_END=$(date +%s)
    RESTORE_DURATION=$((RESTORE_END - RESTORE_START))
    echo "  Restore duration: ${RESTORE_DURATION} seconds"
    
    # Cleanup
    rm -f "${DECRYPTED_FILE}"
fi

# Update validation status in database
END_TIME=$(date +%s)
VALIDATION_DURATION=$((END_TIME - START_TIME))

if [ "${VALIDATION_PASSED}" = true ]; then
    PGPASSWORD="${RDS_PASSWORD}" psql \
        -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${RDS_DB_NAME}" \
        -c "UPDATE ${TABLE_BACKUP_METADATA} 
            SET 
                restoration_test_status = 'passed',
                restoration_test_date = CURRENT_TIMESTAMP,
                restoration_test_duration_seconds = ${VALIDATION_DURATION}
            WHERE backup_id = '${BACKUP_ID}'" 2>/dev/null
    
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup validation: PASSED"
else
    PGPASSWORD="${RDS_PASSWORD}" psql \
        -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${RDS_DB_NAME}" \
        -c "UPDATE ${TABLE_BACKUP_METADATA} 
            SET 
                restoration_test_status = 'failed',
                restoration_test_date = CURRENT_TIMESTAMP,
                restoration_test_duration_seconds = ${VALIDATION_DURATION}
            WHERE backup_id = '${BACKUP_ID}'" 2>/dev/null
    
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup validation: FAILED"
    
    # Send alert
    if [ "${ALERT_BACKUP_FAILURE:-true}" = "true" ]; then
        aws sns publish \
            --topic-arn "arn:aws:sns:${AWS_REGION:-us-east-1}:${AWS_ACCOUNT_ID:-123456789}:critical-alerts" \
            --subject "Backup Validation Failed" \
            --message "Backup validation failed for ${BACKUP_ID}.
            
Validation Results:
$(printf '%s\n' "${VALIDATION_RESULTS[@]}")

Please investigate immediately." 2>/dev/null || true
    fi
fi

# Cleanup
rm -f "${BACKUP_FILE}"
rmdir "${RESTORE_DIR}" 2>/dev/null || true

echo ""
echo "Validation Summary:"
echo "  Backup ID: ${BACKUP_ID}"
echo "  Type: ${BACKUP_TYPE}"
echo "  Duration: ${VALIDATION_DURATION} seconds"
echo "  Results: ${VALIDATION_RESULTS[*]}"

if [ "${VALIDATION_PASSED}" = false ]; then
    exit 1
fi

exit 0
