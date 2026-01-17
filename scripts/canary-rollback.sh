#!/bin/bash
set -euo pipefail

# Canary Rollback Script
# Usage: ./scripts/canary-rollback.sh

# Default parameters
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
DELETE_CANARY="false"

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
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --kube-context)
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --delete-canary)
            DELETE_CANARY="true"
            shift
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --namespace <ns>   Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx> Kubernetes context"
            echo "  --delete-canary    Delete canary deployment after rollback"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

log "Starting canary rollback"

# Step 1: Switch traffic back to 100% stable
log "Step 1: Switching traffic back to 100% stable..."

if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
    # Update Istio VirtualService to 100% stable
    kubectl patch virtualservice parts-finder-api -n "$NAMESPACE" -p "{
      \"spec\": {
        \"http\": [{
          \"route\": [{
            \"destination\": {
              \"host\": \"parts-finder-api.$NAMESPACE.svc.cluster.local\",
              \"subset\": \"stable\"
            },
            \"weight\": 100
          }]
        }]
      }
    }"
    
    success "Updated Istio VirtualService: 100% stable, 0% canary"
else
    warning "Istio VirtualService not found"
fi

# Step 2: Remove canary from service endpoints
log "Step 2: Removing canary from service endpoints..."

kubectl patch service parts-finder-api-service -n "$NAMESPACE" -p '{
  "spec": {
    "selector": {
      "app": "parts-finder-api",
      "version": "stable"
    }
  }
}'

success "Removed canary from service endpoints"

# Step 3: Monitor stable deployment health
log "Step 3: Monitoring stable deployment health..."

STABLE_READY=$(kubectl get deployment parts-finder-api-stable -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")

if [[ "$STABLE_READY" != "0" ]] && [[ "$STABLE_READY" != "null" ]]; then
    success "Stable deployment is healthy: $STABLE_READY replicas ready"
else
    error "Stable deployment is not healthy"
    exit 1
fi

# Step 4: Wait for traffic to drain from canary
log "Step 4: Waiting for traffic to drain from canary..."

sleep 30

# Step 5: Optional - Delete canary deployment
if [[ "$DELETE_CANARY" == "true" ]]; then
    log "Step 5: Deleting canary deployment..."
    
    if kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" &>/dev/null; then
        kubectl delete deployment parts-finder-api-canary -n "$NAMESPACE"
        success "Canary deployment deleted"
    else
        warning "Canary deployment not found"
    fi
else
    log "Step 5: Keeping canary deployment for future reference"
fi

# Step 6: Clean up Istio resources
log "Step 6: Cleaning up Istio resources..."

if kubectl get destinationrule parts-finder-api -n "$NAMESPACE" &>/dev/null; then
    kubectl delete destinationrule parts-finder-api -n "$NAMESPACE"
    success "Istio DestinationRule deleted"
fi

if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
    kubectl delete virtualservice parts-finder-api -n "$NAMESPACE"
    success "Istio VirtualService deleted"
fi

success "Canary rollback completed successfully"

# Log rollback summary
log "Canary rollback summary:"
log "  Traffic: 100% stable"
log "  Canary deployment: $(if [[ "$DELETE_CANARY" == "true" ]]; then echo "deleted"; else echo "kept for reference"; fi)"
log "  Duration: $(date +%Y-%m-%d\ %H:%M:%S)"
log "  Status: SUCCESS"