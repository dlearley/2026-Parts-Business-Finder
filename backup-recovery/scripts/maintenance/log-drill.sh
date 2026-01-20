#!/bin/bash
#
# DR Drill Logging Script
# Records DR drill events in the database
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

# Parse arguments
DRILL_TYPE=""
DRILL_ACTION=""
DRILL_DURATION=""
DRILL_STATUS=""
DRILL_ENVIRONMENT="production"

while [[ $# -gt 0 ]]; do
    case $1 in
        --type)
            DRILL_TYPE="$2"
            shift 2
            ;;
        --action)
            DRILL_ACTION="$2"
            shift 2
            ;;
        --duration)
            DRILL_DURATION="$2"
            shift 2
            ;;
        --status)
            DRILL_STATUS="$2"
            shift 2
            ;;
        --environment)
            DRILL_ENVIRONMENT="$2"
            shift 2
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required arguments
if [ -z "${DRILL_TYPE}" ] || [ -z "${DRILL_ACTION}" ]; then
    echo "Usage: $0 --type <drill_type> --action <start|complete|update> [--duration <seconds>] [--status <status>]"
    echo ""
    echo "Drill Types:"
    echo "  database_failover"
    echo "  cache_failover"
    echo "  api_failure"
    echo "  region_failover"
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

# Generate drill ID
DRILL_ID="DR-DRILL-$(date +%Y%m%d)-$(echo "${DRILL_TYPE}" | head -c 3 | tr '[:lower:]' '[:upper:]')-$(head -c 4 /dev/urandom | xxd -p)"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Recording DR drill event..."
echo "  Drill ID: ${DRILL_ID}"
echo "  Type: ${DRILL_TYPE}"
echo "  Action: ${DRILL_ACTION}"
echo "  Environment: ${DRILL_ENVIRONMENT}"

case "${DRILL_ACTION}" in
    start)
        # Insert new drill record
        PGPASSWORD="${RDS_PASSWORD}" psql \
            -h "${RDS_ENDPOINT}" \
            -p "${RDS_PORT}" \
            -U "${RDS_USERNAME}" \
            -d "${RDS_DB_NAME}" \
            -c "
            INSERT INTO dr_drills (
                drill_name,
                drill_type,
                drill_category,
                scheduled_date,
                actual_start_time,
                status,
                rto_target_seconds,
                rpo_target_seconds,
                team_members,
                metadata
            ) VALUES (
                '$(date +%Y-%m-%d) - ${DRILL_TYPE}',
                '${DRILL_TYPE}',
                '$(echo ${DRILL_TYPE} | sed \"s/_.*//\")',
                CURRENT_DATE,
                CURRENT_TIMESTAMP,
                'in_progress',
                $(get_rto_target "${DRILL_TYPE}"),
                $(get_rpo_target "${DRILL_TYPE}"),
                '[]',
                '{\"environment\": \"${DRILL_ENVIRONMENT}\", \"drill_id\": \"${DRILL_ID}\"}'
            );
            "
        ;;
    
    complete)
        # Update drill record with completion details
        PGPASSWORD="${RDS_PASSWORD}" psql \
            -h "${RDS_ENDPOINT}" \
            -p "${RDS_PORT}" \
            -U "${RDS_USERNAME}" \
            -d "${RDS_DB_NAME}" \
            -c "
            UPDATE dr_drills SET
                actual_end_time = CURRENT_TIMESTAMP,
                rto_actual_seconds = ${DRILL_DURATION:-0},
                status = '$( [ "${DRILL_STATUS}" = "success" ] && echo "passed" || echo "failed" )',
                rto_compliance = $( [ "${DRILL_DURATION:-0}" -le "$(get_rto_target "${DRILL_TYPE}")" ] && echo "true" || echo "false" ),
                findings = 'Drill completed via automated script',
                team_feedback = 'Automated drill execution'
            WHERE drill_type = '${DRILL_TYPE}'
              AND status = 'in_progress'
              AND actual_end_time IS NULL
            ORDER BY actual_start_time DESC
            LIMIT 1;
            "
        ;;
    
    update)
        # Update drill with additional information
        PGPASSWORD="${RDS_PASSWORD}" psql \
            -h "${RDS_ENDPOINT}" \
            -p "${RDS_PORT}" \
            -U "${RDS_USERNAME}" \
            -d "${RDS_DB_NAME}" \
            -c "
            UPDATE dr_drills SET
                metadata = jsonb_set(metadata, '{\"status\": \"${DRILL_STATUS}\"}'::jsonb, '$(echo ${DRILL_DURATION:-0})'::jsonb)
            WHERE drill_type = '${DRILL_TYPE}'
              AND status = 'in_progress'
            LIMIT 1;
            "
        ;;
esac

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Drill event recorded successfully"

# Helper function to get RTO target
get_rto_target() {
    local type="$1"
    case "$type" in
        database_failover) echo "300" ;;
        cache_failover) echo "300" ;;
        api_failure) echo "120" ;;
        region_failover) echo "1800" ;;
        *) echo "900" ;;
    esac
}

# Helper function to get RPO target
get_rpo_target() {
    local type="$1"
    case "$type" in
        database_failover) echo "0" ;;
        cache_failover) echo "0" ;;
        api_failure) echo "0" ;;
        region_failover) echo "600" ;;
        *) echo "300" ;;
    esac
}

exit 0
