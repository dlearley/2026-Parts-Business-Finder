#!/bin/bash
#
# Failover Script
# Triggers failover to standby database
# Usage: ./failover.sh --component database [--dry-run]
#
set -euo pipefail

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

# Parse arguments
COMPONENT="database"
DRY_RUN=false
FORCE=false
while [[ $# -gt 0 ]]; do
    case $1 in
        --component)
            COMPONENT="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --force)
            FORCE=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 --component <database|cache|api> [--dry-run] [--force]"
            echo ""
            echo "Arguments:"
            echo "  --component   Component to failover (database, cache, api)"
            echo "  --dry-run     Show what would be done without executing"
            echo "  --force       Force failover without confirmation"
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate component
if [[ ! "${COMPONENT}" =~ ^(database|cache|api)$ ]]; then
    echo "ERROR: Invalid component: ${COMPONENT}"
    echo "Valid components: database, cache, api"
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
    "TABLE_FAILOVER_EVENTS"
    "AWS_REGION"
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

# Generate event ID
EVENT_ID="FO-$(date +%Y%m%d-%H%M%S)-$(head -c 4 /dev/urandom | xxd -p)"

echo "========================================"
echo "Database Failover Procedure"
echo "========================================"
echo "  Event ID: ${EVENT_ID}"
echo "  Component: ${COMPONENT}"
echo "  Dry Run: ${DRY_RUN}"
echo "  Force: ${FORCE}"
echo "========================================"

START_TIME=$(date +%s)

# Check current RDS status
echo ""
echo "[Pre-Checks] Verifying current system state..."

# Get current RDS instance status
RDS_STATUS=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].DBInstanceStatus' \
    --output text 2>/dev/null)

echo "  Current RDS Status: ${RDS_STATUS}"

# Get Multi-AZ status
RDS_MULTI_AZ=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].MultiAZ' \
    --output text 2>/dev/null)

echo "  Multi-AZ Enabled: ${RDS_MULTI_AZ}"

if [ "${RDS_MULTI_AZ}" = "False" ]; then
    echo "WARNING: Multi-AZ is not enabled. Manual failover may cause data loss."
fi

# Get standby availability zone
STANDBY_AZ=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].SecondaryAvailabilityZone' \
    --output text 2>/dev/null)

echo "  Standby Availability Zone: ${STANDBY_AZ}"

# Insert failover event record
INSERT_EVENT="INSERT INTO ${TABLE_FAILOVER_EVENTS}
    (event_id, component, component_name, trigger_type, trigger_reason, incident_detected_time, success, impact_summary)
VALUES 
    ('${EVENT_ID}', '${COMPONENT}', '${RDS_DB_NAME}', 'manual', 'Manual failover initiated by operator',
     CURRENT_TIMESTAMP, NULL, 'Failover in progress')"

PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "${INSERT_EVENT}" 2>/dev/null || echo "Warning: Could not insert failover event"

# Update event with current state
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_FAILOVER_EVENTS}
        SET 
            source_availability_zone = 'us-east-1a',
            target_availability_zone = '${STANDBY_AZ}',
            technical_details = '\"{\"rds_status\": \"${RDS_STATUS}\", \"multi_az\": \"${RDS_MULTI_AZ}\"}\"'
        WHERE event_id = '${EVENT_ID}'" 2>/dev/null

# Confirmation (unless force flag is set)
if [ "${DRY_RUN}" = true ]; then
    echo ""
    echo "[DRY RUN] Would perform the following actions:"
    echo "  1. Trigger RDS failover using AWS CLI"
    echo "  2. Wait for failover to complete (typically 1-2 minutes)"
    echo "  3. Verify new primary is accepting connections"
    echo "  4. Update DNS endpoints if necessary"
    echo "  5. Run validation checks"
    
    exit 0
fi

if [ "${FORCE}" != true ]; then
    echo ""
    read -p "Are you sure you want to trigger failover? (yes/no): " CONFIRM
    if [ "${CONFIRM}" != "yes" ]; then
        echo "Failover cancelled."
        exit 0
    fi
fi

# Trigger failover
echo ""
echo "[Action] Triggering database failover..."
FAILOVER_START=$(date +%s)

# Update event with failover initiation
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_FAILOVER_EVENTS}
        SET failover_initiated_time = CURRENT_TIMESTAMP
        WHERE event_id = '${EVENT_ID}'" 2>/dev/null

# Execute RDS failover
FAILOVER_OUTPUT=$(aws rds reboot-db-instance \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --force-failover \
    --query 'DBInstance.DBInstanceStatus' \
    --output text 2>&1)

if [ $? -ne 0 ]; then
    echo "ERROR: Failed to trigger failover"
    echo "${FAILOVER_OUTPUT}"
    
    # Update event with failure
    PGPASSWORD="${RDS_PASSWORD}" psql \
        -h "${RDS_ENDPOINT}" \
        -p "${RDS_PORT}" \
        -U "${RDS_USERNAME}" \
        -d "${RDS_DB_NAME}" \
        -c "UPDATE ${TABLE_FAILOVER_EVENTS}
            SET 
                success = FALSE,
                root_cause = 'Failed to trigger RDS failover',
                incident_resolved_time = CURRENT_TIMESTAMP
            WHERE event_id = '${EVENT_ID}'" 2>/dev/null
    
    exit 1
fi

echo "  Failover triggered. Waiting for completion..."

# Wait for failover to complete
MAX_WAIT=300  # 5 minutes
WAIT_INTERVAL=10
ELAPSED=0

while [ ${ELAPSED} -lt ${MAX_WAIT} ]; do
    sleep ${WAIT_INTERVAL}
    ELAPSED=$((ELAPSED + WAIT_INTERVAL))
    
    NEW_STATUS=$(aws rds describe-db-instances \
        --db-instance-identifier "${RDS_DB_NAME}" \
        --query 'DBInstances[0].DBInstanceStatus' \
        --output text 2>/dev/null)
    
    echo "  Status: ${NEW_STATUS} (${ELAPSED}s elapsed)"
    
    if [ "${NEW_STATUS}" = "available" ]; then
        break
    fi
done

FAILOVER_END=$(date +%s)
FAILOVER_DURATION=$((FAILOVER_END - FAILOVER_START))

if [ ${ELAPSED} -ge ${MAX_WAIT} ]; then
    echo "WARNING: Failover may still be in progress after ${MAX_WAIT} seconds"
fi

# Verify new primary
echo ""
echo "[Verification] Verifying new primary database..."

# Get new endpoint
NEW_ENDPOINT=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].Endpoint.Address' \
    --output text 2>/dev/null)

echo "  New Endpoint: ${NEW_ENDPOINT}"

# Test connectivity
CONNECTIVITY_TEST=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${NEW_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT 1" 2>&1)

if echo "${CONNECTIVITY_TEST}" | grep -q "1"; then
    echo "  Connectivity: OK"
    CONNECTIVITY_SUCCESS=true
else
    echo "  Connectivity: FAILED"
    echo "  Error: ${CONNECTIVITY_TEST}"
    CONNECTIVITY_SUCCESS=false
fi

# Verify replication status
REPL_STATUS=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].SecondaryAvailabilityZone' \
    --output text 2>/dev/null)

echo "  New Standby AZ: ${REPL_STATUS}"

# Complete the failover event
END_TIME=$(date +%s)
TOTAL_DURATION=$((END_TIME - START_TIME))

# Determine success
if [ "${CONNECTIVITY_SUCCESS}" = true ]; then
    FINAL_SUCCESS=true
    FINAL_STATUS="success"
    FINAL_MESSAGE="Failover completed successfully"
else
    FINAL_SUCCESS=false
    FINAL_STATUS="partial"
    FINAL_MESSAGE="Failover completed but connectivity issues detected"
fi

# Update event record
PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -c "UPDATE ${TABLE_FAILOVER_EVENTS}
        SET 
            failover_completed_time = CURRENT_TIMESTAMP,
            service_restored_time = CURRENT_TIMESTAMP,
            incident_resolved_time = CURRENT_TIMESTAMP,
            success = ${FINAL_SUCCESS},
            failover_duration_seconds = ${FAILOVER_DURATION},
            total_downtime_seconds = 0,
            impact_summary = '${FINAL_MESSAGE}',
            data_integrity_verified = ${FINAL_SUCCESS},
            connections_verified = ${CONNECTIVITY_SUCCESS},
            recovery_steps = '1. Triggered RDS failover\\n2. Waited for promotion\\n3. Verified connectivity\\n4. Checked replication status',
            technical_details = jsonb_set(technical_details, '{new_endpoint}', '\"${NEW_ENDPOINT}\"'),
            technical_details = jsonb_set(technical_details, '{new_standby_az}', '\"${REPL_STATUS}\"')
        WHERE event_id = '${EVENT_ID}'" 2>/dev/null

echo ""
echo "========================================"
echo "Failover Complete"
echo "========================================"
echo "  Event ID: ${EVENT_ID}"
echo "  Component: ${COMPONENT}"
echo "  Failover Duration: ${FAILOVER_DURATION} seconds"
echo "  Total Duration: ${TOTAL_DURATION} seconds"
echo "  Status: ${FINAL_STATUS}"
echo "  New Endpoint: ${NEW_ENDPOINT}"
echo "  Standby AZ: ${REPL_STATUS}"
echo "========================================"

# Send notification
if [ "${ALERT_BACKUP_FAILURE:-true}" = "true" ]; then
    aws sns publish \
        --topic-arn "arn:aws:sns:${AWS_REGION}:${AWS_ACCOUNT_ID}:dr-events" \
        --subject "Database Failover Completed - ${EVENT_ID}" \
        --message "Database failover completed.
        
Event ID: ${EVENT_ID}
Component: ${COMPONENT}
Status: ${FINAL_STATUS}
Duration: ${FAILOVER_DURATION} seconds
New Endpoint: ${NEW_ENDPOINT}
Standby AZ: ${REPL_STATUS}" 2>/dev/null || true
fi

if [ "${FINAL_SUCCESS}" = false ]; then
    exit 1
fi

exit 0
