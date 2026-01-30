#!/bin/bash

# Parts Business Finder - Rollback Script
# Usage: ./rollback.sh <environment> [options]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

VERSION=""
DRY_RUN=false

usage() {
    echo "Usage: $0 <environment> [options]"
    echo ""
    echo "Environments:"
    echo "  staging      - Rollback staging environment"
    echo "  production   - Rollback production environment"
    echo ""
    echo "Options:"
    echo "  --version <ver>  Rollback to specific version"
    echo "  --dry-run        Show what would be rolled back"
    echo "  --help           Show this help"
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

get_current_version() {
    local env=$1
    kubectl get deployment parts-api -n "${env}" \
        -o jsonpath='{.spec.template.spec.containers[0].image}' | \
        sed 's/.*://'
}

get_previous_version() {
    local env=$1
    kubectl rollout history deployment/parts-api -n "${env}" --revision=0 2>/dev/null | \
        grep -oP 'Revision \d+' | tail -2 | head -1 | grep -oP '\d+'
}

notify_rollback() {
    local env=$1
    local from_version=$2
    local to_version=$3
    
    log_info "Notifying team of rollback..."
    # ./notify-slack.sh "#incidents" ":warning: Rollback initiated: ${env} from ${from_version} to ${to_version}"
}

perform_rollback() {
    local env=$1
    local version=$2
    
    log_info "Starting rollback for ${env}..."
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would rollback deployment/parts-api in ${env}"
        return 0
    fi
    
    if [ -n "$version" ]; then
        # Rollback to specific version
        log_info "Rolling back to version: ${version}"
        kubectl set image deployment/parts-api \
            -n "${env}" \
            parts-api="123456789.dkr.ecr.us-east-1.amazonaws.com/parts-finder-api:${version}"
    else
        # Rollback to previous revision
        log_info "Rolling back to previous revision"
        kubectl rollout undo deployment/parts-api -n "${env}"
    fi
    
    # Wait for rollback to complete
    log_info "Waiting for rollback to complete..."
    kubectl rollout status deployment/parts-api -n "${env}" --timeout=300s
    
    log_info "Rollback deployment complete"
}

verify_rollback() {
    local env=$1
    
    log_info "Verifying rollback..."
    
    # Check pods are running
    local ready_pods=$(kubectl get deployment parts-api -n "${env}" \
        -o jsonpath='{.status.readyReplicas}')
    local desired_pods=$(kubectl get deployment parts-api -n "${env}" \
        -o jsonpath='{.spec.replicas}')
    
    if [ "$ready_pods" != "$desired_pods" ]; then
        log_error "Not all pods are ready: ${ready_pods}/${desired_pods}"
        return 1
    fi
    
    # Health check
    local endpoint
    if [ "$env" = "production" ]; then
        endpoint="https://api.parts-finder.com/health"
    else
        endpoint="https://api.staging.parts-finder.com/health"
    fi
    
    if curl -sf "${endpoint}" > /dev/null 2>&1; then
        log_info "Health check passed"
    else
        log_error "Health check failed"
        return 1
    fi
    
    log_info "Rollback verified successfully"
    return 0
}

# Parse arguments
ENVIRONMENT=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --version)
            VERSION="$2"
            shift 2
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --help|-h)
            usage
            exit 0
            ;;
        staging|production)
            ENVIRONMENT="$1"
            shift
            ;;
        *)
            log_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

if [ -z "$ENVIRONMENT" ]; then
    log_error "Environment required"
    usage
    exit 1
fi

# Main execution
log_info "============================================"
log_info "Parts Business Finder Rollback"
log_info "============================================"
log_info "Environment: ${ENVIRONMENT}"
log_info "Dry Run: ${DRY_RUN}"

current_version=$(get_current_version "${ENVIRONMENT}")
log_info "Current version: ${current_version}"

if [ -n "$VERSION" ]; then
    log_info "Target version: ${VERSION}"
else
    log_info "Target: Previous revision"
fi

# Confirm rollback
if [ "$DRY_RUN" != true ]; then
    log_warn "Are you sure you want to rollback ${ENVIRONMENT}? (y/n)"
    read -r confirm
    if [ "$confirm" != "y" ]; then
        log_info "Rollback cancelled"
        exit 0
    fi
fi

notify_rollback "${ENVIRONMENT}" "${current_version}" "${VERSION:-previous}"
perform_rollback "${ENVIRONMENT}" "${VERSION}"

if verify_rollback "${ENVIRONMENT}"; then
    new_version=$(get_current_version "${ENVIRONMENT}")
    log_info "============================================"
    log_info "Rollback SUCCESSFUL"
    log_info "New version: ${new_version}"
    log_info "============================================"
else
    log_error "============================================"
    log_error "Rollback verification FAILED"
    log_error "Manual intervention may be required"
    log_error "============================================"
    exit 1
fi
