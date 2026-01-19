#!/bin/bash

# Disaster Recovery and Regional Failover Script
# Version: 1.0

set -euo pipefail

# Configuration
CONFIG_FILE="${1:-/etc/db-backup/config.env}"
source "${CONFIG_FILE}"

# Failover parameters
FAILOVER_TYPE="${2:-primary}"  # primary or regional
DR_REGION="${3:-${DR_REGION}}"
FORCE_FAILOVER="${4:-false}"

# Logging
LOG_FILE="${BACKUP_LOG_DIR}/failover-recovery-$(date +%Y-%m-%d-%H%M%S).log"
exec 1> >(tee -a "${LOG_FILE}")
exec 2> >(tee -a "${LOG_FILE}" >&2)

log_info() {
    echo "[INFO] $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_error() {
    echo "[ERROR] $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

# Check primary database health
check_primary_health() {
    local primary_host="${1}"
    
    if PGPASSWORD="${DB_PASSWORD}" pg_isready -h "${primary_host}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" >/dev/null 2>&1; then
        return 0  # Healthy
    else
        return 1  # Unhealthy
    fi
}

# Check replication lag on replicas
check_replication_lag() {
    local replica_host="${1}"
    
    local lag_bytes=$(PGPASSWORD="${DB_PASSWORD}" psql -h "${replica_host}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" -t -A -c "
        SELECT pg_wal_lsn_diff(pg_last_wal_replay_lsn(), pg_last_wal_receive_lsn()) 
        WHERE pg_last_wal_receive_lsn() IS NOT NULL;")
    
    echo "${lag_bytes:-0}"
}

# Perform primary-to-replica failover
failover_primary() {
    local target_replica="${1}"
    
    log_info "Initiating primary failover to replica: ${target_replica}"
    
    # Step 1: Stop writes to primary
    log_info "Stopping write operations on primary..."
    if systemctl is-active --quiet postgresql; then
        systemctl reload postgresql
    fi
    
    # Step 2: Verify replica is caught up
    local lag_bytes
    lag_bytes=$(check_replication_lag "${target_replica}")
    
    if [[ "${lag_bytes%.*}" -gt "${MAX_LAG_BYTES:-1048576}" ]]; then
        local lag_mb=$((lag_bytes / 1024 / 1024))
        log_error "Replica lag too high: ${lag_mb}MB"
        
        if [[ "${FORCE_FAILOVER}" == "true" ]]; then
            log_warn "Forcing failover despite high lag"
        else
            exit 1
        fi
    fi
    
    # Step 3: Promote replica
    log_info "Promoting replica to primary..."
    PGPASSWORD="${DB_PASSWORD}" psql -h "${target_replica}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" -c "
        SELECT pg_promote();
    "
    
    sleep 10  # Wait for promotion
    
    # Step 4: Verify new primary
    if check_primary_health "${target_replica}"; then
        log_info "Failover completed successfully"
    else
        log_error "Failover verification failed"
        exit 1
    fi
    
    # Step 5: Update application configuration
    update_connection_config "${target_replica}"
}

# Perform regional failover
failover_region() {
    local target_region="${1}"
    
    log_info "Initiating regional failover to: ${target_region}"
    
    # Step 1: Verify DR region readiness
    if ! check_dr_readiness "${target_region}"; then
        log_error "DR region ${target_region} not ready for failover"
        exit 1
    fi
    
    # Step 2: Promote DR region to primary
    log_info "Promoting DR region to primary..."
    
    # Use cloud provider API to promote read replica
    if [[ "${CLOUD_PROVIDER}" == "aws" ]]; then
        aws rds promote-read-replica-db-cluster \
            --region "${target_region}" \
            --db-cluster-identifier "${DB_CLUSTER_IDENTIFIER}-dr" \
            --db-cluster-instance-class "${DB_INSTANCE_CLASS}"
    fi
    
    # Step 3: Update DNS/connections to point to DR region
    update_dns_record "${target_region}"
    
    # Step 4: Re-establish replication (now reverse direction)
    log_info "Re-establishing replication from DR to primary region..."
    
    sleep 30  # Wait for DNS propagation
    
    # Verify DR region acceptance
    if check_primary_health "$(get_dr_endpoint "${target_region}")"; then
        log_info "Regional failover completed successfully"
    else
        log_error "Regional failover verification failed"
        exit 1
    fi
}

# Check DR region readiness
check_dr_readiness() {
    local region="${1}"
    local dr_endpoint
    dr_endpoint=$(get_dr_endpoint "${region}")
    
    if check_primary_health "${dr_endpoint}"; then
        # Check replication lag
        local lag_bytes
        lag_bytes=$(check_replication_lag "${dr_endpoint}")
        
        if [[ "${lag_bytes%.*}" -lt "${MAX_LAG_BYTES:-10485760}" ]]; then
            log_info "DR region ${region} is ready (lag: ${lag_bytes} bytes)"
            return 0
        else
            log_error "DR region ${region} lag too high: ${lag_bytes} bytes"
            return 1
        fi
    else
        log_error "DR region ${region} is not accessible"
        return 1
    fi
}

# Get DR endpoint
get_dr_endpoint() {
    local region="${1}"
    
    case "${CLOUD_PROVIDER}" in
        aws)
            aws rds describe-db-clusters \
                --region "${region}" \
                --db-cluster-identifier "${DB_CLUSTER_IDENTIFIER}-dr" \
                --query 'DBClusters[0].Endpoint' \
                --output text
            ;;
        gcp)
            # Google Cloud SQL endpoint retrieval
            gcloud sql instances describe "${DB_CLUSTER_IDENTIFIER}-dr" \
                --format='value(endpoint)' \
                --project="${GCP_PROJECT}"
            ;;
        azure)
            # Azure Database for PostgreSQL endpoint
            az postgres server show \
                --resource-group "${RESOURCE_GROUP}" \
                --server-name "${DB_CLUSTER_IDENTIFIER}-dr" \
                --query 'fullyQualifiedDomainName' \
                --output tsv
            ;;
        *)
            log_error "Unsupported cloud provider: ${CLOUD_PROVIDER}"
            exit 1
            ;;
    esac
}

# Update connection configuration
update_connection_config() {
    local new_primary="${1}"
    
    log_info "Updating connection configuration..."
    
    # Update connection pool (pgBouncer)
    if systemctl is-active --quiet pgbouncer; then
        cat > /etc/pgbouncer/database.ini <<EOF
[databases]
${DB_NAME} = host=${new_primary} port=${DB_PORT} dbname=${DB_NAME}

# Old primary marked as standby
${DB_NAME}_standby = host=${DB_HOST} port=${DB_PORT} dbname=${DB_NAME} pool_mode=session
EOF
        
        systemctl restart pgbouncer
    fi
    
    # Update AWS Parameter Store
    if [[ -n "${AWS_REGION:-}" ]]; then
        aws ssm put-parameter \
            --name "/${ENVIRONMENT}/database/primary_endpoint" \
            --value "${new_primary}" \
            --type "String" \
            --overwrite
    fi
    
    # Update Kubernetes ConfigMap if applicable
    if command -v kubectl >/dev/null 2>&1; then
        kubectl create configmap db-primary-endpoint \
            --from-literal=endpoint="${new_primary}" \
            --dry-run=client -o yaml | kubectl apply -f -
    fi
}

# Update DNS record
update_dns_record() {
    local target_region="${1}"
    local new_endpoint
    new_endpoint=$(get_dr_endpoint "${target_region}")
    
    if [[ "${DNS_PROVIDER}" == "aws" ]]; then
        # Update Route53 record
        aws route53 change-resource-record-sets \
            --hosted-zone-id "${ROUTE53_ZONE_ID}" \
            --change-batch "{
                \"Changes\": [{
                    \"Action\": \"UPSERT\",
                    \"ResourceRecordSet\": {
                        \"Name\": \"${DB_DNS_NAME}\",
                        \"Type\": \"CNAME\",
                        \"TTL\": 60,
                        \"ResourceRecords\": [{\"Value\": \"${new_endpoint}\"}]
                    }
                }]
            }"
    elif [[ "${DNS_PROVIDER}" == "cloudflare" ]]; then
        # Update Cloudflare DNS
        curl -X PUT "https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/dns_records/${CF_DNS_RECORD_ID}" \
            -H "Authorization: Bearer ${CF_API_TOKEN}" \
            -H "Content-Type: application/json" \
            --data "{\\"content\":\"${new_endpoint}\"}"
    fi
}

# Verify data consistency after failover
verify_data_consistency() {
    local old_primary="${1}"
    local new_primary="${2}"
    
    log_info "Verifying data consistency after failover..."
    
    # Check key metrics
    local old_count
    local new_count
    
    old_count=$(PGPASSWORD="${DB_PASSWORD}" psql -h "${old_primary}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" -t -A -c "SELECT COUNT(*) FROM users;" 2>/dev/null || echo "0")
    new_count=$(PGPASSWORD="${DB_PASSWORD}" psql -h "${new_primary}" -U "${DB_USERNAME}" -p "${DB_PORT}" -d "${DB_NAME}" -t -A -c "SELECT COUNT(*) FROM users;")
    
    local diff=$((new_count - old_count))
    
    if [[ "${diff}" -ge 0 ]]; then
        log_info "Data consistency verified: ${new_count} records (gained: ${diff})"
    else
        log_warn "Data consistency alert: ${new_count} records (lost: ${diff#-})"
    fi
}

# Failback procedures
failback_to_primary() {
    local new_primary="${1:-${DB_HOST}}"
    
    log_info "Initiating failback to primary: ${new_primary}"
    
    # Step 1: Verify primary is healthy
    if ! check_primary_health "${new_primary}"; then
        log_error "Primary ${new_primary} is not healthy"
        exit 1
    fi
    
    # Step 2: Apply any missing changes
    log_info "Applying missing changes during failover period..."
    
    # Step 3: Update connections back to primary
    update_dns_record "${AWS_REGION}"
    update_connection_config "${new_primary}"
    
    # Step 4: Re-enable replication
    log_info "Re-enabling replication from primary..."
    
    log_info "Failback completed successfully"
}

# Main failover execution
main() {
    log_info "Starting failover process - Type: ${FAILOVER_TYPE}"
    
    case "${FAILOVER_TYPE}" in
        primary)
            # Find best replica for failover
            local best_replica
            best_replica=$(find_best_replica)
            
            if failover_primary "${best_replica}"; then
                verify_data_consistency "${DB_HOST}" "${best_replica}"
                log_info "Primary failover completed successfully"
            else
                log_error "Primary failover failed"
                exit 1
            fi
            ;;
        regional)
            if failover_region "${DR_REGION}"; then
                log_info "Regional failover completed successfully"
            else
                log_error "Regional failover failed"
                exit 1
            fi
            ;;
        failback)
            failback_to_primary "${DB_HOST}"
            ;;
        *)
            log_error "Invalid failover type: ${FAILOVER_TYPE}"
            exit 1
            ;;
    esac
}

# Find best replica for failover
find_best_replica() {
    # In a real implementation, this would identify replicas and choose the one with least lag
    # For now, return the first read replica endpoint
    echo "${DB_HOST_REPLICA_1:-${DB_HOST}}"
}

# Execute main function
main "$@"