#!/bin/bash
set -euo pipefail

# Rollback Script for Parts Finder Platform
# Usage: ./scripts/rollback.sh --deployment parts-finder-api --strategy blue-green

# Default parameters
DEPLOYMENT=""
NAMESPACE="parts-finder"
STRATEGY="blue-green"
VALIDATE="true"
KUBE_CONTEXT=""
REVISION=""
TIMEOUT=300

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --deployment)
            DEPLOYMENT="$2"
            shift 2
            ;;
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --strategy)
            STRATEGY="$2"
            shift 2
            ;;
        --validate)
            VALIDATE="$2"
            shift 2
            ;;
        --kube-context)
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --revision)
            REVISION="$2"
            shift 2
            ;;
        --timeout)
            TIMEOUT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --deployment <name>     Deployment name (required for rolling strategy)"
            echo "  --namespace <ns>        Kubernetes namespace (default: parts-finder)"
            echo "  --strategy <type>       Rollback strategy (blue-green/canary/rolling)"
            echo "  --validate <bool>       Validate rollback (default: true)"
            echo "  --kube-context <ctx>    Kubernetes context"
            echo "  --revision <num>        Specific revision to rollback to (rolling only)"
            echo "  --timeout <seconds>     Rollback timeout (default: 300s)"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required parameters
if [[ -z "$DEPLOYMENT" ]] && [[ "$STRATEGY" == "rolling" ]]; then
    error "Deployment name is required for rolling strategy"
    exit 1
fi

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

log "Starting rollback process"
log "Strategy: $STRATEGY"
log "Namespace: $NAMESPACE"
log "Deployment: ${DEPLOYMENT:-N/A}"
log "Validate: $VALIDATE"
log "Timeout: ${TIMEOUT}s"

# Record rollback start time
ROLLBACK_START_TIME=$(date +%s)

# Step 1: Get current deployment revision history
log "Step 1: Checking deployment revision history..."

case "$STRATEGY" in
    "blue-green")
        rollback_blue_green
        ;;
    "canary")
        rollback_canary
        ;;
    "rolling")
        rollback_rolling
        ;;
    *)
        error "Unknown rollback strategy: $STRATEGY"
        exit 1
        ;;
esac

# Step 2: Validate rollback
if [[ "$VALIDATE" == "true" ]]; then
    log "Step 2: Validating rollback..."
    
    if ! validate_rollback; then
        error "Rollback validation failed"
        exit 1
    fi
    
    success "Rollback validation passed"
fi

# Calculate rollback duration
ROLLBACK_END_TIME=$(date +%s)
ROLLBACK_DURATION=$((ROLLBACK_END_TIME - ROLLBACK_START_TIME))

success "Rollback completed successfully in ${ROLLBACK_DURATION} seconds"

# Log rollback summary
log "Rollback Summary:"
log "  Strategy: $STRATEGY"
log "  Duration: ${ROLLBACK_DURATION}s"
log "  Status: SUCCESS"
log "  Time: $(date)"

# Generate rollback report
if [[ -f "scripts/generate-deployment-report.sh" ]]; then
    ./scripts/generate-deployment-report.sh \
        --type "rollback" \
        --strategy "$STRATEGY" \
        --namespace "$NAMESPACE" \
        --duration "$ROLLBACK_DURATION" \
        --status "success"
fi

# Functions for different rollback strategies
rollback_blue_green() {
    log "Executing blue-green rollback..."
    
    # Determine current active environment
    BLUE_DEPLOYMENT="parts-finder-api-blue"
    GREEN_DEPLOYMENT="parts-finder-api-green"
    SERVICE_NAME="parts-finder-api-service"
    
    CURRENT_ACTIVE=""
    
    if kubectl get deployment "$BLUE_DEPLOYMENT" -n "$NAMESPACE" &>/dev/null; then
        BLUE_READY=$(kubectl get deployment "$BLUE_DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' || echo "0")
        if [[ "$BLUE_READY" != "null" ]] && [[ "$BLUE_READY" -gt 0 ]]; then
            CURRENT_ACTIVE="blue"
        fi
    fi
    
    if kubectl get deployment "$GREEN_DEPLOYMENT" -n "$NAMESPACE" &>/dev/null; then
        GREEN_READY=$(kubectl get deployment "$GREEN_DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' || echo "0")
        if [[ "$GREEN_READY" != "null" ]] && [[ "$GREEN_READY" -gt 0 ]]; then
            CURRENT_ACTIVE="green"
        fi
    fi
    
    if [[ -z "$CURRENT_ACTIVE" ]]; then
        error "Cannot determine current active environment"
        exit 1
    fi
    
    log "Current active environment: $CURRENT_ACTIVE"
    
    # Switch to inactive environment
    TARGET_ENVIRONMENT=$([ "$CURRENT_ACTIVE" = "blue" ] && echo "green" || echo "blue")
    TARGET_DEPLOYMENT=$([ "$TARGET_ENVIRONMENT" = "blue" ] && echo "$BLUE_DEPLOYMENT" || echo "$GREEN_DEPLOYMENT")
    
    log "Switching traffic back to $TARGET_ENVIRONMENT environment"
    
    # Update service to point to target environment
    kubectl patch service "$SERVICE_NAME" -n "$NAMESPACE" -p "{
      \"spec\": {
        \"selector\": {
          \"app\": \"parts-finder-api\",
          \"environment\": \"$TARGET_ENVIRONMENT\"
        }
      }
    }"
    
    # Update ingress if exists
    if kubectl get ingress parts-finder-api-ingress -n "$NAMESPACE" &>/dev/null; then
        kubectl patch ingress parts-finder-api-ingress -n "$NAMESPACE" -p "{
          \"spec\": {
            \"rules\": [{
              \"http\": {
                \"paths\": [{
                  \"path\": \"/\",
                  \"pathType\": \"Prefix\",
                  \"backend\": {
                    \"service\": {
                      \"name\": \"$SERVICE_NAME\",
                      \"port\": {
                        \"number\": 3000
                      }
                    }
                  }
                }]
              }
            }]
          }
        }"
    fi
    
    success "Traffic switched to $TARGET_ENVIRONMENT environment"
    
    # Wait for service to stabilize
    sleep 30
}

rollback_canary() {
    log "Executing canary rollback..."
    
    # Use the canary rollback script
    if [[ -f "./scripts/canary-rollback.sh" ]]; then
        ./scripts/canary-rollback.sh --namespace "$NAMESPACE" --delete-canary
    else
        error "Canary rollback script not found"
        exit 1
    fi
}

rollback_rolling() {
    log "Executing rolling deployment rollback..."
    
    # Check if specific revision is provided
    if [[ -n "$REVISION" ]]; then
        log "Rolling back to specific revision: $REVISION"
        kubectl rollout undo deployment/"$DEPLOYMENT" -n "$NAMESPACE" --to-revision="$REVISION"
    else
        log "Rolling back to previous revision"
        kubectl rollout undo deployment/"$DEPLOYMENT" -n "$NAMESPACE"
    fi
    
    # Wait for rollout to complete
    log "Waiting for rollback to complete..."
    if kubectl rollout status deployment/"$DEPLOYMENT" -n "$NAMESPACE" --timeout="$TIMEOUT"s; then
        success "Rollback completed successfully"
    else
        error "Rollback failed to complete within ${TIMEOUT} seconds"
        exit 1
    fi
}

validate_rollback() {
    log "Validating rollback..."
    
    case "$STRATEGY" in
        "blue-green")
            validate_blue_green_rollback
            ;;
        "canary")
            validate_canary_rollback
            ;;
        "rolling")
            validate_rolling_rollback
            ;;
    esac
}

validate_blue_green_rollback() {
    log "Validating blue-green rollback..."
    
    # Check service endpoints
    SERVICE_ENDPOINTS=$(kubectl get endpoints parts-finder-api-service -n "$NAMESPACE" -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null || echo "")
    
    if [[ -z "$SERVICE_ENDPOINTS" ]]; then
        error "Service has no ready endpoints"
        return 1
    fi
    
    # Test service connectivity
    if kubectl run validation-pod --image=curlimages/curl --rm -i --restart=Never -- \
        curl -f -s http://parts-finder-api-service.$NAMESPACE.svc.cluster.local/health > /dev/null; then
        success "Service connectivity validation passed"
    else
        warning "Service connectivity validation failed"
    fi
    
    return 0
}

validate_canary_rollback() {
    log "Validating canary rollback..."
    
    # Check that canary deployment is removed
    if kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" &>/dev/null; then
        warning "Canary deployment still exists"
    else
        success "Canary deployment removed"
    fi
    
    # Check stable deployment health
    STABLE_READY=$(kubectl get deployment parts-finder-api-stable -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
    
    if [[ "$STABLE_READY" != "0" ]] && [[ "$STABLE_READY" != "null" ]]; then
        success "Stable deployment is healthy: $STABLE_READY replicas ready"
    else
        error "Stable deployment is not healthy"
        return 1
    fi
    
    return 0
}

validate_rolling_rollback() {
    log "Validating rolling deployment rollback..."
    
    # Check deployment status
    DEPLOYMENT_STATUS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.conditions[?(@.type=="Available")].status}')
    
    if [[ "$DEPLOYMENT_STATUS" == "True" ]]; then
        success "Deployment is available"
    else
        error "Deployment is not available"
        return 1
    fi
    
    # Check ready replicas
    READY_REPLICAS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
    
    if [[ "$READY_REPLICAS" != "0" ]] && [[ "$READY_REPLICAS" != "null" ]]; then
        success "Deployment has $READY_REPLICAS ready replicas"
    else
        error "Deployment has no ready replicas"
        return 1
    fi
    
    # Test application health
    if kubectl run validation-pod --image=curlimages/curl --rm -i --restart=Never -- \
        curl -f -s http://"$DEPLOYMENT"."$NAMESPACE".svc.cluster.local:3000/health > /dev/null; then
        success "Application health check passed"
    else
        warning "Application health check failed"
    fi
    
    return 0
}