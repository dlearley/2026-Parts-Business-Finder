#!/bin/bash
set -euo pipefail

# Traffic Split Script for Manual Traffic Management
# Usage: ./scripts/traffic-split.sh --percentage 25 --strategy canary

# Default parameters
PERCENTAGE=""
STRATEGY="canary"
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
TARGET_ENVIRONMENT=""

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
        --percentage)
            PERCENTAGE="$2"
            shift 2
            ;;
        --strategy)
            STRATEGY="$2"
            shift 2
            ;;
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --kube-context)
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --target-environment)
            TARGET_ENVIRONMENT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --percentage <%>          Traffic percentage to shift (0-100)"
            echo "  --strategy <strategy>    Traffic splitting strategy (canary/blue-green)"
            echo "  --namespace <ns>        Kubernetes namespace (default: parts-finder)"
            echo "  --target-environment <env> Target environment for blue-green (blue/green)"
            echo "  --kube-context <ctx>    Kubernetes context"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required parameters
if [[ -z "$PERCENTAGE" ]]; then
    error "Percentage parameter is required"
    exit 1
fi

if [[ $PERCENTAGE -lt 0 ]] || [[ $PERCENTAGE -gt 100 ]]; then
    error "Percentage must be between 0 and 100"
    exit 1
fi

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

log "Starting traffic split adjustment"
log "Percentage: ${PERCENTAGE}%"
log "Strategy: $STRATEGY"
log "Namespace: $NAMESPACE"

case "$STRATEGY" in
    "canary")
        adjust_canary_traffic
        ;;
    "blue-green")
        adjust_blue_green_traffic
        ;;
    *)
        error "Unknown strategy: $STRATEGY"
        exit 1
        ;;
esac

success "Traffic split adjustment completed"

# Functions for different strategies

adjust_canary_traffic() {
    log "Adjusting canary traffic split..."
    
    # Check if Istio VirtualService exists
    if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
        # Update Istio VirtualService
        kubectl patch virtualservice parts-finder-api -n "$NAMESPACE" -p "{
          \"spec\": {
            \"http\": [{
              \"route\": [{
                \"destination\": {
                  \"host\": \"parts-finder-api.$NAMESPACE.svc.cluster.local\",
                  \"subset\": \"stable\"
                },
                \"weight\": $((100 - PERCENTAGE))
              }, {
                \"destination\": {
                  \"host\": \"parts-finder-api.$NAMESPACE.svc.cluster.local\",
                  \"subset\": \"canary\"
                },
                \"weight\": $PERCENTAGE
              }]
            }]
          }
        }"
        
        success "Updated Istio VirtualService: $((100 - PERCENTAGE))% stable, ${PERCENTAGE}% canary"
        
        # Verify the change
        sleep 5
        verify_traffic_split "$PERCENTAGE"
        
    else
        warning "Istio VirtualService not found"
        warning "Current setup does not support dynamic traffic splitting"
        warning "For canary deployments, use the canary promotion scripts instead"
    fi
}

adjust_blue_green_traffic() {
    log "Adjusting blue-green traffic..."
    
    if [[ -z "$TARGET_ENVIRONMENT" ]]; then
        # Determine current active environment
        BLUE_READY=$(kubectl get deployment parts-finder-api-blue -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        GREEN_READY=$(kubectl get deployment parts-finder-api-green -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        
        if [[ "$BLUE_READY" != "null" ]] && [[ "$BLUE_READY" -gt 0 ]]; then
            TARGET_ENVIRONMENT="green"
        elif [[ "$GREEN_READY" != "null" ]] && [[ "$GREEN_READY" -gt 0 ]]; then
            TARGET_ENVIRONMENT="blue"
        else
            error "Cannot determine active environment"
            exit 1
        fi
    fi
    
    log "Target environment: $TARGET_ENVIRONMENT"
    
    # For blue-green, we switch 100% at a time
    if [[ $PERCENTAGE -eq 100 ]]; then
        kubectl patch service parts-finder-api-service -n "$NAMESPACE" -p "{
          \"spec\": {
            \"selector\": {
              \"app\": \"parts-finder-api\",
              \"environment\": \"$TARGET_ENVIRONMENT\"
            }
          }
        }"
        
        success "Switched traffic to $TARGET_ENVIRONMENT environment (100%)"
    elif [[ $PERCENTAGE -eq 0 ]]; then
        # Switch to the other environment
        OTHER_ENV=$([ "$TARGET_ENVIRONMENT" = "blue" ] && echo "green" || echo "blue")
        kubectl patch service parts-finder-api-service -n "$NAMESPACE" -p "{
          \"spec\": {
            \"selector\": {
              \"app\": \"parts-finder-api\",
              \"environment\": \"$OTHER_ENV\"
            }
          }
        }"
        
        success "Switched traffic to $OTHER_ENV environment (100%)"
    else
        warning "Blue-green strategy only supports 0% or 100% traffic split"
        warning "Using 100% traffic split to $TARGET_ENVIRONMENT environment"
        
        kubectl patch service parts-finder-api-service -n "$NAMESPACE" -p "{
          \"spec\": {
            \"selector\": {
              \"app\": \"parts-finder-api\",
              \"environment\": \"$TARGET_ENVIRONMENT\"
            }
          }
        }"
        
        success "Switched traffic to $TARGET_ENVIRONMENT environment (100%)"
    fi
}

verify_traffic_split() {
    local expected_canary="$1"
    log "Verifying traffic split..."
    
    # Check VirtualService configuration
    if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
        CANARY_WEIGHT=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[1].weight}' 2>/dev/null || echo "0")
        STABLE_WEIGHT=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[0].weight}' 2>/dev/null || echo "0")
        
        log "Current traffic split: $STABLE_WEIGHT% stable, $CANARY_WEIGHT% canary"
        
        if [[ "$CANARY_WEIGHT" == "$expected_canary" ]]; then
            success "Traffic split verification passed"
        else
            warning "Traffic split mismatch: expected $expected_canary%, got $CANARY_WEIGHT%"
        fi
    fi
    
    # Check service endpoints
    STABLE_ENDPOINTS=$(kubectl get endpoints parts-finder-api-service -n "$NAMESPACE" -o jsonpath='{.subsets[0].addresses}' 2>/dev/null | grep -c "stable" || echo "0")
    CANARY_ENDPOINTS=$(kubectl get endpoints parts-finder-api-service -n "$NAMESPACE" -o jsonpath='{.subsets[0].addresses}' 2>/dev/null | grep -c "canary" || echo "0")
    
    log "Service endpoints: $STABLE_ENDPOINTS stable, $CANARY_ENDPOINTS canary"
    
    # Monitor for 1 minute to observe traffic distribution
    log "Monitoring traffic distribution for 1 minute..."
    
    for i in {1..6}; do
        sleep 10
        
        # Check canary deployment status
        CANARY_READY=$(kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        STABLE_READY=$(kubectl get deployment parts-finder-api-stable -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        
        log "Monitoring $i/6: Stable ready: $STABLE_READY, Canary ready: $CANARY_READY"
    done
}

# Display current traffic split status
show_current_status() {
    log "Current traffic split status:"
    
    if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
        CANARY_WEIGHT=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[1].weight}' 2>/dev/null || echo "0")
        STABLE_WEIGHT=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[0].weight}' 2>/dev/null || echo "0")
        
        echo "Canary traffic: $CANARY_WEIGHT%"
        echo "Stable traffic: $STABLE_WEIGHT%"
    else
        echo "Istio VirtualService not found"
    fi
    
    # Show deployment status
    echo ""
    echo "Deployment status:"
    kubectl get deployments -n "$NAMESPACE" -l app=parts-finder-api
    
    echo ""
    echo "Service endpoints:"
    kubectl get endpoints parts-finder-api-service -n "$NAMESPACE"
}

# If no percentage specified, show current status
if [[ -z "$PERCENTAGE" ]]; then
    show_current_status
    exit 0
fi

log "Traffic split adjustment completed"