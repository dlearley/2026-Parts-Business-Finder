#!/bin/bash
#
# Replication Lag Check Script
# Monitors database replication lag and alerts if it exceeds thresholds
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

# Thresholds (in seconds)
WARNING_THRESHOLD="${ALERT_REPLICATION_LAG_THRESHOLD:-10}"
CRITICAL_THRESHOLD="${ALERT_REPLICATION_LAG_CRITICAL:-30}"

echo "========================================"
echo "Replication Health Check"
echo "Generated: $(date '+%Y-%m-%d %H:%M:%S')"
echo "========================================"
echo ""

# Check RDS replica lag
echo "[RDS Synchronous Replica]"
REPLICA_LAG=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].SecondaryAvailabilityZone' \
    --output text 2>/dev/null)

# Get actual replica lag using SQL
REPL_LAG_SECONDS=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT EXTRACT(EPOCH FROM (pg_current_wal_lsn() - sent_lsn)) FROM pg_stat_replication" 2>/dev/null | head -1 | tr -d ' ')

if [ -z "${REPL_LAG_SECONDS}" ] || [ "${REPL_LAG_SECONDS}" = "" ]; then
    REPL_LAG_SECONDS=0
fi

echo "  Synchronous Replica Lag: ${REPL_LAG_SECONDS} seconds"
echo "  Standby AZ: ${REPLICA_LAG}"

# Check cross-region replication lag (if configured)
echo ""
echo "[Cross-Region Replication]"
CROSS_REGION_LAG=$(aws s3api get-bucket-replication \
    --bucket "${S3_BACKUP_BUCKET}" \
    --query 'ReplicationConfiguration.Rules[0].Metrics.seconds' \
    --output text 2>/dev/null || echo "N/A")

echo "  Cross-Region Lag: ${CROSS_REGION_LAG} seconds"

# Check Multi-AZ status
echo ""
echo "[Multi-AZ Status]"
MULTI_AZ_STATUS=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].MultiAZ' \
    --output text 2>/dev/null)

echo "  Multi-AZ Enabled: ${MULTI_AZ_STATUS}"

# Check instance status
echo ""
echo "[Instance Status]"
INSTANCE_STATUS=$(aws rds describe-db-instances \
    --db-instance-identifier "${RDS_DB_NAME}" \
    --query 'DBInstances[0].DBInstanceStatus' \
    --output text 2>/dev/null)

echo "  Status: ${INSTANCE_STATUS}"

# Get connection count
echo ""
echo "[Connections]"
CONNECTIONS=$(PGPASSWORD="${RDS_PASSWORD}" psql \
    -h "${RDS_ENDPOINT}" \
    -p "${RDS_PORT}" \
    -U "${RDS_USERNAME}" \
    -d "${RDS_DB_NAME}" \
    -t -c "SELECT count(*) FROM pg_stat_activity" 2>/dev/null | tr -d ' ')

echo "  Active Connections: ${CONNECTIONS}"

# Get IOPS
echo ""
echo "[Performance Metrics]"
READ_IOPS=$(aws cloudwatch get-metric-statistics \
    --namespace "AWS/RDS" \
    --metric-name "ReadIOPS" \
    --dimensions "Name=DBInstanceIdentifier,Value=${RDS_DB_NAME}" \
    --start-time "$(date -u -d '5 minutes ago' +%Y-%m-%dT%H:%M:%SZ)" \
    --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --period 60 \
    --statistics Average \
    --query 'Datapoints[0].Average' \
    --output text 2>/dev/null || echo "N/A")

WRITE_IOPS=$(aws cloudwatch get-metric-statistics \
    --namespace "AWS/RDS" \
    --metric-name "WriteIOPS" \
    --dimensions "Name=DBInstanceIdentifier,Value=${RDS_DB_NAME}" \
    --start-time "$(date -u -d '5 minutes ago' +%Y-%m-%dT%H:%M:%SZ)" \
    --end-time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --period 60 \
    --statistics Average \
    --query 'Datapoints[0].Average' \
    --output text 2>/dev/null || echo "N/A")

echo "  Read IOPS: ${READ_IOPS}"
echo "  Write IOPS: ${WRITE_IOPS}"

# Summary and alerts
echo ""
echo "========================================"
echo "Summary"
echo "========================================"

# Determine health status
EXIT_CODE=0
STATUS="HEALTHY"

if [ "${INSTANCE_STATUS}" != "available" ]; then
    echo "Status: CRITICAL (Instance status: ${INSTANCE_STATUS})"
    EXIT_CODE=2
    STATUS="CRITICAL"
elif (( $(echo "${REPL_LAG_SECONDS} >= ${CRITICAL_THRESHOLD}" | bc -l) )); then
    echo "Status: CRITICAL (Replication lag: ${REPL_LAG_SECONDS}s >= ${CRITICAL_THRESHOLD}s)"
    EXIT_CODE=2
    STATUS="CRITICAL"
elif (( $(echo "${REPL_LAG_SECONDS} >= ${WARNING_THRESHOLD}" | bc -l) )); then
    echo "Status: WARNING (Replication lag: ${REPL_LAG_SECONDS}s >= ${WARNING_THRESHOLD}s)"
    EXIT_CODE=1
    STATUS="WARNING"
else
    echo "Status: HEALTHY (All metrics within normal range)"
fi

# Publish CloudWatch metric
aws cloudwatch put-metric-data \
    --namespace "PartsFinder/Replication" \
    --metric-data "MetricName=ReplicaLag,Value=${REPL_LAG_SECONDS},Unit=Seconds" \
    --dimensions "DBInstance=${RDS_DB_NAME}" 2>/dev/null || true

# Send alert if critical
if [ "${EXIT_CODE}" -ge 2 ]; then
    echo ""
    echo "ALERT: Sending critical alert..."
    
    aws sns publish \
        --topic-arn "arn:aws:sns:${AWS_REGION}:${AWS_ACCOUNT_ID}:critical-alerts" \
        --subject "Replication Alert: ${STATUS}" \
        --message "Database replication health check shows issues.
        
Status: ${STATUS}
Instance: ${RDS_DB_NAME}
Instance Status: ${INSTANCE_STATUS}
Replication Lag: ${REPL_LAG_SECONDS} seconds
Threshold (Critical): ${CRITICAL_THRESHOLD} seconds

Please investigate immediately.

Generated: $(date '+%Y-%m-%d %H:%M:%S')" 2>/dev/null || true
fi

# Send warning if applicable
if [ "${EXIT_CODE}" -eq 1 ]; then
    echo ""
    echo "ALERT: Sending warning alert..."
    
    aws sns publish \
        --topic-arn "arn:aws:sns:${AWS_REGION}:${AWS_ACCOUNT_ID}:warning-alerts" \
        --subject "Replication Warning: Elevated Lag" \
        --message "Database replication lag is elevated.
        
Instance: ${RDS_DB_NAME}
Replication Lag: ${REPL_LAG_SECONDS} seconds
Warning Threshold: ${WARNING_THRESHOLD} seconds

Monitor closely.

Generated: $(date '+%Y-%m-%d %H:%M:%S')" 2>/dev/null || true
fi

echo ""
echo "========================================"

exit ${EXIT_CODE}
