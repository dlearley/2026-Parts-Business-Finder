#!/bin/bash
set -euo pipefail

# Canary Promotion Script
# Usage: ./scripts/canary-promote.sh --percentage 25

# Default parameters
PERCENTAGE=""
NAMESPACE="parts-finder"
KUBE_CONTEXT=""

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

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --percentage)
            PERCENTAGE="$2"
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
        --help)
            echo "Usage: $0 --percentage <percentage>"
            echo "Options:"
            echo "  --percentage <%>    Traffic percentage for canary (required: 0-100)"
            echo "  --namespace <ns>   Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx> Kubernetes context"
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

log "Promoting canary to ${PERCENTAGE}% traffic"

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
else
    # Simple load balancing without Istio
    warning "Istio VirtualService not found, cannot adjust traffic split automatically"
    warning "Current setup does not support dynamic traffic splitting"
    warning "Manual intervention may be required"
fi

# Log the change
log "Canary traffic promoted to ${PERCENTAGE}%"

# Monitor for 2 minutes after promotion
log "Monitoring canary for 2 minutes after promotion..."
sleep 120

# Check canary health after promotion
CANARY_READY=$(kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
if [[ "$CANARY_READY" != "0" ]] && [[ "$CANARY_READY" != "null" ]]; then
    success "Canary deployment is healthy after promotion"
else
    warning "Canary deployment health check failed after promotion"
fi

success "Canary promotion completed"