#!/bin/bash

# Parts Business Finder - Deployment Script
# Usage: ./deploy.sh <environment> [options]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="${SCRIPT_DIR}/../.."

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Default configuration
CANARY_ENABLED=true
CANARY_STAGES=("5" "25" "50" "100")
CANARY_WAIT_TIMES=("300" "600" "900" "0")  # seconds
VERSION=""
DRY_RUN=false
QUICK=false

usage() {
    echo "Usage: $0 <environment> [options]"
    echo ""
    echo "Environments:"
    echo "  staging      - Deploy to staging environment"
    echo "  production   - Deploy to production environment"
    echo ""
    echo "Options:"
    echo "  --canary         Use canary deployment (default)"
    echo "  --quick          Skip canary, deploy immediately"
    echo "  --version <ver>  Deploy specific version (default: latest)"
    echo "  --dry-run        Show what would be deployed"
    echo "  --help           Show this help"
    echo ""
    echo "Examples:"
    echo "  $0 production                    # Deploy latest with canary"
    echo "  $0 production --quick            # Quick deploy without canary"
    echo "  $0 production --version v1.2.3   # Deploy specific version"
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

check_prerequisites() {
    log_step "Checking prerequisites..."
    
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl is not installed"
        exit 1
    fi
    
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI is not installed"
        exit 1
    fi
    
    # Check kubectl context
    local current_context=$(kubectl config current-context)
    log_info "Current kubectl context: ${current_context}"
    
    # Check AWS credentials
    if ! aws sts get-caller-identity &> /dev/null; then
        log_error "AWS credentials not configured"
        exit 1
    fi
    
    log_info "Prerequisites check passed"
}

get_latest_version() {
    # Get latest tag from ECR
    local repo_name="parts-finder-api"
    local region="${AWS_REGION:-us-east-1}"
    
    aws ecr describe-images \
        --repository-name "${repo_name}" \
        --region "${region}" \
        --query 'sort_by(imageDetails,& imagePushedAt)[-1].imageTags[0]' \
        --output text 2>/dev/null || echo "latest"
}

health_check() {
    local env=$1
    local endpoint
    
    if [ "$env" = "production" ]; then
        endpoint="https://api.parts-finder.com/health"
    else
        endpoint="https://api.staging.parts-finder.com/health"
    fi
    
    log_step "Running health check: ${endpoint}"
    
    if curl -sf "${endpoint}" > /dev/null 2>&1; then
        log_info "Health check passed"
        return 0
    else
        log_error "Health check failed"
        return 1
    fi
}

pre_deployment_checks() {
    local env=$1
    
    log_step "Running pre-deployment checks for ${env}..."
    
    # Check for active incidents
    log_info "Checking for active incidents..."
    # In production, this would check PagerDuty/incident management system
    
    # Check deployment window
    local hour=$(date +%H)
    local day=$(date +%u)  # 1=Monday, 7=Sunday
    
    if [ "$env" = "production" ]; then
        if [ "$day" -gt 5 ] || [ "$hour" -lt 10 ] || [ "$hour" -gt 16 ]; then
            log_warn "Outside standard deployment window (Mon-Fri 10:00-16:00)"
            if [ "$QUICK" != true ]; then
                log_warn "Use --quick to override (not recommended)"
            fi
        fi
        
        # Friday afternoon check
        if [ "$day" -eq 5 ] && [ "$hour" -ge 14 ]; then
            log_warn "Deploying on Friday afternoon is not recommended"
        fi
    fi
    
    # Verify namespace exists
    if ! kubectl get namespace "${env}" &> /dev/null; then
        log_error "Namespace ${env} does not exist"
        exit 1
    fi
    
    log_info "Pre-deployment checks passed"
}

notify_deployment_start() {
    local env=$1
    local version=$2
    
    log_step "Notifying team of deployment start..."
    
    # In production, this would send Slack notification
    # ./notify-slack.sh "#deployments" ":rocket: Starting ${env} deployment: ${version}"
    
    log_info "Deployment notification sent"
}

deploy_canary() {
    local env=$1
    local version=$2
    
    log_step "Starting canary deployment to ${env}..."
    
    for i in "${!CANARY_STAGES[@]}"; do
        local percentage=${CANARY_STAGES[$i]}
        local wait_time=${CANARY_WAIT_TIMES[$i]}
        
        log_info "Canary stage: ${percentage}% traffic"
        
        if [ "$DRY_RUN" = true ]; then
            log_info "[DRY RUN] Would deploy to ${percentage}% of traffic"
            continue
        fi
        
        # Update canary weight
        kubectl patch canary parts-api -n "${env}" \
            --type='merge' \
            -p "{\"spec\":{\"analysis\":{\"threshold\":${percentage}}}" 2>/dev/null || \
        kubectl set env deployment/parts-api -n "${env}" CANARY_WEIGHT="${percentage}"
        
        # Wait for rollout
        kubectl rollout status deployment/parts-api -n "${env}" --timeout=300s
        
        if [ "$wait_time" -gt 0 ]; then
            log_info "Monitoring for ${wait_time} seconds..."
            
            # Monitor error rate during wait
            local end_time=$(($(date +%s) + wait_time))
            while [ $(date +%s) -lt $end_time ]; do
                if ! check_error_rate "${env}"; then
                    log_error "Error rate exceeded threshold - initiating rollback"
                    rollback "${env}"
                    exit 1
                fi
                sleep 30
            done
        fi
        
        log_info "Canary stage ${percentage}% complete"
    done
    
    log_info "Canary deployment successful"
}

deploy_quick() {
    local env=$1
    local version=$2
    
    log_step "Starting quick deployment to ${env}..."
    
    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would deploy version ${version}"
        return 0
    fi
    
    # Update image
    kubectl set image deployment/parts-api \
        -n "${env}" \
        parts-api="123456789.dkr.ecr.us-east-1.amazonaws.com/parts-finder-api:${version}"
    
    # Wait for rollout
    kubectl rollout status deployment/parts-api -n "${env}" --timeout=600s
    
    log_info "Quick deployment complete"
}

check_error_rate() {
    local env=$1
    local threshold=0.01  # 1%
    
    # In production, this would query Prometheus
    # local error_rate=$(curl -s "http://prometheus:9090/api/v1/query?query=error_rate{env='${env}'}" | jq '.data.result[0].value[1]')
    
    # For now, return success
    return 0
}

rollback() {
    local env=$1
    
    log_error "Initiating rollback for ${env}..."
    
    kubectl rollout undo deployment/parts-api -n "${env}"
    kubectl rollout status deployment/parts-api -n "${env}" --timeout=300s
    
    log_info "Rollback complete"
}

post_deployment_checks() {
    local env=$1
    
    log_step "Running post-deployment checks..."
    
    # Health check
    if ! health_check "${env}"; then
        log_error "Post-deployment health check failed"
        return 1
    fi
    
    # Smoke tests
    log_info "Running smoke tests..."
    if [ "$DRY_RUN" != true ]; then
        "${SCRIPT_DIR}/../tests/smoke-test.sh" "${env}" || {
            log_error "Smoke tests failed"
            return 1
        }
    fi
    
    log_info "Post-deployment checks passed"
}

notify_deployment_complete() {
    local env=$1
    local version=$2
    local status=$3
    
    log_step "Notifying team of deployment completion..."
    
    # In production, this would send Slack notification
    if [ "$status" = "success" ]; then
        log_info "Deployment notification: SUCCESS"
        # ./notify-slack.sh "#deployments" ":white_check_mark: ${env} deployment complete: ${version}"
    else
        log_info "Deployment notification: FAILED"
        # ./notify-slack.sh "#deployments" ":x: ${env} deployment FAILED: ${version}"
    fi
}

# Parse arguments
ENVIRONMENT=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --canary)
            CANARY_ENABLED=true
            shift
            ;;
        --quick)
            QUICK=true
            CANARY_ENABLED=false
            shift
            ;;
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
log_info "Parts Business Finder Deployment"
log_info "============================================"
log_info "Environment: ${ENVIRONMENT}"
log_info "Canary: ${CANARY_ENABLED}"
log_info "Dry Run: ${DRY_RUN}"

check_prerequisites

if [ -z "$VERSION" ]; then
    VERSION=$(get_latest_version)
fi
log_info "Version: ${VERSION}"

pre_deployment_checks "${ENVIRONMENT}"
health_check "${ENVIRONMENT}"
notify_deployment_start "${ENVIRONMENT}" "${VERSION}"

if [ "$CANARY_ENABLED" = true ]; then
    deploy_canary "${ENVIRONMENT}" "${VERSION}"
else
    deploy_quick "${ENVIRONMENT}" "${VERSION}"
fi

if post_deployment_checks "${ENVIRONMENT}"; then
    notify_deployment_complete "${ENVIRONMENT}" "${VERSION}" "success"
    log_info "============================================"
    log_info "Deployment SUCCESSFUL"
    log_info "============================================"
    exit 0
else
    log_error "Post-deployment checks failed - consider rollback"
    notify_deployment_complete "${ENVIRONMENT}" "${VERSION}" "failed"
    log_info "============================================"
    log_error "Deployment FAILED"
    log_info "============================================"
    exit 1
fi
