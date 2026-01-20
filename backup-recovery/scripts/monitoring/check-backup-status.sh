#!/bin/bash
#
# Backup Status Check Script
# Checks the status of recent backups and reports any failures
# Can be run manually or scheduled via cron
#
set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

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

echo "========================================"
echo "Backup Status Report"
echo "Generated: $(date '+%Y-%m-%d %H:%M:%S')"
echo "========================================"
echo ""

# Get last 24 hours backup statistics
echo "[Last 24 Hours]"
LAST_24H_STATS=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "
    SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'success') as successful,
        COUNT(*) FILTER (WHERE status = 'failed') as failed,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
        ROUND(AVG(duration_seconds)::numeric, 2) as avg_duration_sec,
        SUM(backup_size_bytes) as total_bytes
    FROM ${TABLE_BACKUP_METADATA}
    WHERE created_at > NOW() - INTERVAL '24 hours'" 2>/dev/null)

TOTAL=$(echo "${LAST_24H_STATS}" | cut -d'|' -f1 | tr -d ' ')
SUCCESS=$(echo "${LAST_24H_STATS}" | cut -d'|' -f2 | tr -d ' ')
FAILED=$(echo "${LAST_24H_STATS}" | cut -d'|' -f3 | tr -d ' ')
IN_PROGRESS=$(echo "${LAST_24H_STATS}" | cut -d'|' -f4 | tr -d ' ')
AVG_DURATION=$(echo "${LAST_24H_STATS}" | cut -d'|' -f5 | tr -d ' ')
TOTAL_BYTES=$(echo "${LAST_24H_STATS}" | cut -d'|' -f6 | tr -d ' ')

echo "  Total Backups: ${TOTAL}"
echo "  Successful: ${SUCCESS}"
echo "  Failed: ${FAILED}"
echo "  In Progress: ${IN_PROGRESS}"
echo "  Avg Duration: ${AVG_DURATION} seconds"
echo "  Total Size: $(numfmt --to=iec ${TOTAL_BYTES:-0} 2>/dev/null || echo "${TOTAL_BYTES} bytes")"
echo ""

# Success rate
if [ -n "${TOTAL}" ] && [ "${TOTAL}" -gt 0 ]; then
    SUCCESS_RATE=$(echo "scale=2; (${SUCCESS} / ${TOTAL}) * 100" | bc 2>/dev/null || echo "N/A")
    echo "  Success Rate: ${SUCCESS_RATE}%"
fi

# Check for failed backups
echo ""
echo "[Failed Backups - Last 7 Days]"
FAILED_BACKUPS=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "
    SELECT backup_id, backup_type, start_time, end_time, error_message
    FROM ${TABLE_BACKUP_METADATA}
    WHERE status = 'failed'
      AND created_at > NOW() - INTERVAL '7 days'
    ORDER BY created_at DESC
    LIMIT 10" 2>/dev/null)

if [ -n "${FAILED_BACKUPS}" ]; then
    echo "${FAILED_BACKUPS}" | while IFS='|' read -r backup_id backup_type start_time end_time error_message; do
        echo "  - ${backup_id} (${backup_type})"
        echo "    Error: ${error_message:-Unknown}"
    done
else
    echo "  No failed backups in the last 7 days"
fi

# Check for in-progress backups that may be stuck
echo ""
echo "[In-Progress Backups (>2 hours)]"
STUCK_BACKUPS=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "
    SELECT backup_id, backup_type, start_time
    FROM ${TABLE_BACKUP_METADATA}
    WHERE status = 'in_progress'
      AND start_time < NOW() - INTERVAL '2 hours'" 2>/dev/null)

if [ -n "${STUCK_BACKUPS}" ]; then
    echo "${STUCK_BACKUPS}" | while IFS='|' read -r backup_id backup_type start_time; do
        echo "  WARNING: ${backup_id} (${backup_type}) started at ${start_time}"
    done
else
    echo "  No stuck backups detected"
fi

# Check last successful backup
echo ""
echo "[Last Successful Backup]"
LAST_SUCCESS=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "
    SELECT backup_id, backup_type, end_time, duration_seconds, backup_size_bytes
    FROM ${TABLE_BACKUP_METADATA}
    WHERE status = 'success'
    ORDER BY end_time DESC
    LIMIT 1" 2>/dev/null)

if [ -n "${LAST_SUCCESS}" ]; then
    LAST_ID=$(echo "${LAST_SUCCESS}" | cut -d'|' -f1 | tr -d ' ')
    LAST_TYPE=$(echo "${LAST_SUCCESS}" | cut -d'|' -f2 | tr -d ' ')
    LAST_TIME=$(echo "${LAST_SUCCESS}" | cut -d'|' -f3 | tr -d ' ')
    LAST_DURATION=$(echo "${LAST_SUCCESS}" | cut -d'|' -f4 | tr -d ' ')
    LAST_SIZE=$(echo "${LAST_SUCCESS}" | cut -d'|' -f5 | tr -d ' ')
    
    echo "  Backup ID: ${LAST_ID}"
    echo "  Type: ${LAST_TYPE}"
    echo "  Completed: ${LAST_TIME}"
    echo "  Duration: ${LAST_DURATION} seconds"
    echo "  Size: $(numfmt --to=iec ${LAST_SIZE:-0} 2>/dev/null || echo "${LAST_SIZE} bytes")"
fi

# Check pending validation
echo ""
echo "[Pending Validations]"
PENDING_VALIDATION=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "
    SELECT COUNT(*) FROM ${TABLE_BACKUP_METADATA}
    WHERE status = 'success' AND restoration_test_status = 'pending'
    AND created_at > NOW() - INTERVAL '7 days'" 2>/dev/null | tr -d ' ')

echo "  Pending restore tests: ${PENDING_VALIDATION:-0}"

# Summary and alerts
echo ""
echo "========================================"
echo "Summary"
echo "========================================"

# Calculate health score
if [ -n "${TOTAL}" ] && [ "${TOTAL}" -gt 0 ]; then
    SUCCESS_RATE=$(echo "scale=2; (${SUCCESS} / ${TOTAL}) * 100" | bc 2>/dev/null || echo "0")
    
    if (( $(echo "${SUCCESS_RATE} >= 99.9" | bc -l) )); then
        echo "Health Status: HEALTHY (${SUCCESS_RATE}% success rate)"
        EXIT_CODE=0
    elif (( $(echo "${SUCCESS_RATE} >= 95" | bc -l) )); then
        echo "Health Status: WARNING (${SUCCESS_RATE}% success rate)"
        EXIT_CODE=1
    else
        echo "Health Status: CRITICAL (${SUCCESS_RATE}% success rate)"
        EXIT_CODE=2
    fi
else
    echo "Health Status: UNKNOWN (no backup data)"
    EXIT_CODE=1
fi

# Send alert if there are failed backups
if [ -n "${FAILED}" ] && [ "${FAILED}" -gt 0 ]; then
    echo ""
    echo "ALERT: ${FAILED} backup(s) failed in the last 24 hours"
    
    if [ "${ALERT_BACKUP_FAILURE:-true}" = "true" ]; then
        aws sns publish \
            --topic-arn "arn:aws:sns:${AWS_REGION:-us-east-1}:${AWS_ACCOUNT_ID:-123456789}:backup-notifications" \
            --subject "Backup Alert: ${FAILED} Failed Backups" \
            --message "Backup status report shows ${FAILED} failed backups in the last 24 hours.
            
Please check the backup system and investigate failures.
            
Generated: $(date '+%Y-%m-%d %H:%M:%S')" 2>/dev/null || true
    fi
fi

echo ""
echo "========================================"

exit ${EXIT_CODE:-0}
