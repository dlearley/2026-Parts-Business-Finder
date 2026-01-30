#!/bin/bash

# Parts Business Finder - Region Failover Script
# Usage: ./failover.sh <target-region> [options]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
PRIMARY_REGION="us-east-1"
SECONDARY_REGION="us-west-2"
HOSTED_ZONE_ID="${HOSTED_ZONE_ID:-ZXXXXXXXXXXXXX}"

DRY_RUN=false
SKIP_CONFIRMATION=false

usage() {
    echo "Usage: $0 <target-region> [options]"
    echo ""
    echo "Target Regions:"
    echo "  us-east-1    - Failover to primary region"
    echo "  us-west-2    - Failover to secondary region"
    echo ""
    echo "Options:"
    echo "  --dry-run              Show what would happen"
    echo "  --skip-confirmation    Skip confirmation prompt"
    echo "  --help                 Show this help"
}

log_info() {
    echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"
}

log_step() {
    echo -e "${BLUE}[STEP]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"
}

check_region_health() {
    local region=$1
    
    log_step "Checking health of ${region}..."
    
    # Check EKS cluster
    if aws eks describe-cluster \
        --name parts-finder-${region} \
        --region "${region}" \
        --query 'cluster.status' \
        --output text 2>/dev/null | grep -q "ACTIVE"; then
        log_info "EKS cluster: ACTIVE"
    else
        log_warn "EKS cluster: NOT ACTIVE or UNREACHABLE"
        return 1
    fi
    
    # Check RDS
    local db_status=$(aws rds describe-db-instances \
        --region "${region}" \
        --db-instance-identifier "parts-finder-${region}" \
        --query 'DBInstances[0].DBInstanceStatus' \
        --output text 2>/dev/null || echo "unavailable")
    
    if [ "$db_status" = "available" ]; then
        log_info "RDS: available"
    else
        log_warn "RDS: ${db_status}"
        return 1
    fi
    
    return 0
}

promote_database() {
    local target_region=$1
    
    log_step "Promoting database in ${target_region}..."
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would promote RDS replica in ${target_region}"
        return 0
    fi
    
    local replica_id="parts-finder-replica-${target_region}"
    
    # Check if already primary
    local is_replica=$(aws rds describe-db-instances \
        --region "${target_region}" \
        --db-instance-identifier "${replica_id}" \
        --query 'DBInstances[0].ReadReplicaSourceDBInstanceIdentifier' \
        --output text 2>/dev/null || echo "")
    
    if [ -z "$is_replica" ] || [ "$is_replica" = "None" ]; then
        log_info "Database is already primary or standalone"
        return 0
    fi
    
    # Promote replica
    aws rds promote-read-replica \
        --region "${target_region}" \
        --db-instance-identifier "${replica_id}"
    
    log_info "Database promotion initiated"
    
    # Wait for promotion
    log_info "Waiting for database promotion to complete..."
    aws rds wait db-instance-available \
        --region "${target_region}" \
        --db-instance-identifier "${replica_id}"
    
    log_info "Database promotion complete"
}

update_dns() {
    local target_region=$1
    
    log_step "Updating DNS to point to ${target_region}..."
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would update Route53 DNS records"
        return 0
    fi
    
    local target_endpoint
    if [ "$target_region" = "us-east-1" ]; then
        target_endpoint="api-east.parts-finder.com"
    else
        target_endpoint="api-west.parts-finder.com"
    fi
    
    # Update Route53 records
    aws route53 change-resource-record-sets \
        --hosted-zone-id "${HOSTED_ZONE_ID}" \
        --change-batch '{
            "Changes": [{
                "Action": "UPSERT",
                "ResourceRecordSet": {
                    "Name": "api.parts-finder.com",
                    "Type": "CNAME",
                    "TTL": 60,
                    "ResourceRecords": [{"Value": "'${target_endpoint}'"}]
                }
            }]
        }'
    
    log_info "DNS update initiated"
    
    # Wait for propagation
    log_info "Waiting for DNS propagation (60 seconds)..."
    sleep 60
    
    log_info "DNS updated successfully"
}

scale_target_region() {
    local target_region=$1
    
    log_step "Scaling up resources in ${target_region}..."
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would scale up Kubernetes deployments"
        return 0
    fi
    
    # Update kubeconfig for target region
    aws eks update-kubeconfig \
        --name "parts-finder-${target_region}" \
        --region "${target_region}"
    
    # Scale up deployments
    kubectl scale deployment parts-api \
        -n production \
        --replicas=10
    
    # Ensure HPA is active
    kubectl patch hpa parts-api \
        -n production \
        -p '{"spec":{"minReplicas":5,"maxReplicas":20}}'
    
    log_info "Resources scaled up in ${target_region}"
}

verify_failover() {
    local target_region=$1
    
    log_step "Verifying failover to ${target_region}..."
    
    # Check API endpoint
    local endpoint="https://api.parts-finder.com/health"
    local retries=5
    
    while [ $retries -gt 0 ]; do
        if curl -sf "${endpoint}" > /dev/null 2>&1; then
            log_info "API endpoint healthy"
            break
        fi
        log_warn "API not yet healthy, retrying in 10 seconds..."
        sleep 10
        retries=$((retries - 1))
    done
    
    if [ $retries -eq 0 ]; then
        log_error "API endpoint not healthy after failover"
        return 1
    fi
    
    # Verify region
    local response_region=$(curl -sf "${endpoint}" | jq -r '.region // "unknown"')
    if [ "$response_region" != "$target_region" ]; then
        log_warn "Response region (${response_region}) doesn't match target (${target_region})"
    fi
    
    log_info "Failover verification complete"
    return 0
}

notify_team() {
    local target_region=$1
    local status=$2
    
    log_step "Notifying team..."
    
    # In production, this would send Slack/PagerDuty notifications
    if [ "$status" = "success" ]; then
        log_info "Failover notification: SUCCESS"
        # ./notify-slack.sh "#incidents" ":white_check_mark: Failover to ${target_region} complete"
    else
        log_error "Failover notification: FAILED"
        # ./notify-slack.sh "#incidents" ":x: Failover to ${target_region} FAILED"
    fi
}

# Parse arguments
TARGET_REGION=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --skip-confirmation)
            SKIP_CONFIRMATION=true
            shift
            ;;
        --help|-h)
            usage
            exit 0
            ;;
        us-east-1|us-west-2)
            TARGET_REGION="$1"
            shift
            ;;
        *)
            log_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

if [ -z "$TARGET_REGION" ]; then
    log_error "Target region required"
    usage
    exit 1
fi

# Main execution
log_info "============================================"
log_info "Region Failover"
log_info "============================================"
log_info "Target Region: ${TARGET_REGION}"
log_info "Dry Run: ${DRY_RUN}"
log_info "============================================"

# Confirmation
if [ "$SKIP_CONFIRMATION" != true ] && [ "$DRY_RUN" != true ]; then
    log_warn "This will failover all production traffic to ${TARGET_REGION}"
    log_warn "Are you sure? (type 'yes' to confirm)"
    read -r confirm
    if [ "$confirm" != "yes" ]; then
        log_info "Failover cancelled"
        exit 0
    fi
fi

# Check target region health
if ! check_region_health "${TARGET_REGION}"; then
    log_error "Target region ${TARGET_REGION} is not healthy"
    exit 1
fi

# Execute failover
promote_database "${TARGET_REGION}"
scale_target_region "${TARGET_REGION}"
update_dns "${TARGET_REGION}"

# Verify
if verify_failover "${TARGET_REGION}"; then
    notify_team "${TARGET_REGION}" "success"
    log_info "============================================"
    log_info "Failover SUCCESSFUL"
    log_info "Active Region: ${TARGET_REGION}"
    log_info "============================================"
else
    notify_team "${TARGET_REGION}" "failed"
    log_error "============================================"
    log_error "Failover FAILED"
    log_error "Manual intervention required"
    log_error "============================================"
    exit 1
fi
