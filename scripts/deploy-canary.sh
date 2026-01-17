#!/bin/bash
set -euo pipefail

# Canary Deployment Script for Parts Finder Platform
# Usage: ./scripts/deploy-canary.sh --image parts-finder-api:v1.2.0 --initial-traffic 5

# Default parameters
IMAGE=""
ENVIRONMENT="production"
INITIAL_TRAFFIC=5
MAX_ERROR_RATE=1.0
MAX_LATENCY_P99=250
AUTO_PROMOTE="true"
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
REPLICAS=5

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
        --image)
            IMAGE="$2"
            shift 2
            ;;
        --environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --initial-traffic)
            INITIAL_TRAFFIC="$2"
            shift 2
            ;;
        --max-error-rate)
            MAX_ERROR_RATE="$2"
            shift 2
            ;;
        --max-latency-p99)
            MAX_LATENCY_P99="$2"
            shift 2
            ;;
        --auto-promote)
            AUTO_PROMOTE="$2"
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
        --replicas)
            REPLICAS="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 --image <image> [options]"
            echo "Options:"
            echo "  --image <image>           Docker image to deploy (required)"
            echo "  --environment <env>       Environment (staging/production)"
            echo "  --initial-traffic <%>     Initial traffic to canary (default: 5%)"
            echo "  --max-error-rate <%>      Max error rate for promotion (default: 1.0%)"
            echo "  --max-latency-p99 <ms>    Max P99 latency (default: 250ms)"
            echo "  --auto-promote <bool>    Enable auto-promotion (default: true)"
            echo "  --namespace <ns>          Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx>      Kubernetes context"
            echo "  --replicas <count>        Number of replicas (default: 5)"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required parameters
if [[ -z "$IMAGE" ]]; then
    error "Image parameter is required"
    exit 1
fi

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

# Set namespace
NAMESPACE="$ENVIRONMENT"

# Determine deployment names
STABLE_DEPLOYMENT="parts-finder-api-stable"
CANARY_DEPLOYMENT="parts-finder-api-canary"
SERVICE_NAME="parts-finder-api-service"

log "Starting canary deployment"
log "Image: $IMAGE"
log "Environment: $ENVIRONMENT"
log "Namespace: $NAMESPACE"
log "Initial traffic: ${INITIAL_TRAFFIC}%"
log "Max error rate: ${MAX_ERROR_RATE}%"
log "Max latency P99: ${MAX_LATENCY_P99}ms"
log "Auto-promote: $AUTO_PROMOTE"

# Step 1: Deploy canary version alongside stable
log "Step 1: Deploying canary version alongside stable..."

# Check if stable deployment exists
if ! kubectl get deployment "$STABLE_DEPLOYMENT" -n "$NAMESPACE" &>/dev/null; then
    error "Stable deployment $STABLE_DEPLOYMENT not found. Deploy stable version first."
    exit 1
fi

# Create canary deployment
log "Creating canary deployment: $CANARY_DEPLOYMENT"

# Get stable deployment image for reference
STABLE_IMAGE=$(kubectl get deployment "$STABLE_DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}')
log "Stable deployment image: $STABLE_IMAGE"

cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: $CANARY_DEPLOYMENT
  namespace: $NAMESPACE
  labels:
    app: parts-finder-api
    version: canary
spec:
  replicas: 1
  selector:
    matchLabels:
      app: parts-finder-api
      version: canary
  template:
    metadata:
      labels:
        app: parts-finder-api
        version: canary
    spec:
      containers:
      - name: api
        image: $IMAGE
        ports:
        - containerPort: 3000
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 5
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        env:
        - name: NODE_ENV
          value: $ENVIRONMENT
        - name: PORT
          value: "3000"
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: POD_NAMESPACE
          valueFrom:
            fieldRef:
              fieldPath: metadata.namespace
EOF

# Step 2: Wait for canary pods to be ready
log "Step 2: Waiting for canary pods to be ready..."
if kubectl wait --for=condition=Available deployment/"$CANARY_DEPLOYMENT" -n "$NAMESPACE" --timeout=300s; then
    success "Canary deployment is ready"
else
    error "Canary deployment failed to become ready"
    exit 1
fi

# Step 3: Configure traffic splitting
log "Step 3: Configuring traffic splitting..."

# Create service with both stable and canary selectors
kubectl patch service "$SERVICE_NAME" -n "$NAMESPACE" -p "{
  \"spec\": {
    \"selector\": {
      \"app\": \"parts-finder-api\"
    }
  }
}"

# Apply Istio virtual service for traffic splitting (if Istio is available)
if kubectl get deployment istiod -n istio-system &>/dev/null; then
    log "Istio detected, creating VirtualService for traffic splitting..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: networking.istio.io/v1beta1
kind: VirtualService
metadata:
  name: parts-finder-api
  namespace: $NAMESPACE
spec:
  hosts:
  - parts-finder-api.$NAMESPACE.svc.cluster.local
  http:
  - route:
    - destination:
        host: parts-finder-api.$NAMESPACE.svc.cluster.local
        subset: stable
      weight: $((100 - INITIAL_TRAFFIC))
    - destination:
        host: parts-finder-api.$NAMESPACE.svc.cluster.local
        subset: canary
      weight: $INITIAL_TRAFFIC
---
apiVersion: networking.istio.io/v1beta1
kind: DestinationRule
metadata:
  name: parts-finder-api
  namespace: $NAMESPACE
spec:
  host: parts-finder-api.$NAMESPACE.svc.cluster.local
  subsets:
  - name: stable
    labels:
      version: stable
  - name: canary
    labels:
      version: canary
EOF
else
    # Simple load balancing without Istio - alternate requests manually
    log "Istio not detected, using simple load balancing"
fi

success "Traffic split configured: $((100 - INITIAL_TRAFFIC))% stable, ${INITIAL_TRAFFIC}% canary"

# Step 4: Monitor metrics for 5 minutes
log "Step 4: Monitoring canary metrics for 5 minutes..."

CANARY_END_TIME=$(($(date +%s) + 300))  # 5 minutes from now
PROMOTION_STAGES=(25 50 100)
STAGE_INDEX=0

while [[ $(date +%s) -lt $CANARY_END_TIME ]]; do
    log "Monitoring canary (Stage $((STAGE_INDEX + 1))/3)..."
    
    # Check if canary pods are healthy
    CANARY_READY=$(kubectl get deployment "$CANARY_DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' || echo "0")
    if [[ "$CANARY_READY" == "0" ]] || [[ "$CANARY_READY" == "null" ]]; then
        error "Canary deployment has no ready replicas"
        break
    fi
    
    # Get error rate and latency metrics (simplified check)
    ERROR_RATE=0
    LATENCY_P99=0
    
    # Check application logs for errors
    ERROR_COUNT=$(kubectl logs -n "$NAMESPACE" -l app=parts-finder-api,version=canary --tail=100 | grep -i "error\|exception" | wc -l || echo "0")
    LOG_COUNT=$(kubectl logs -n "$NAMESPACE" -l app=parts-finder-api,version=canary --tail=100 | wc -l || echo "1")
    
    if [[ $LOG_COUNT -gt 0 ]]; then
        ERROR_RATE=$(echo "scale=2; $ERROR_COUNT * 100 / $LOG_COUNT" | bc -l)
    fi
    
    # Test latency (simplified)
    LATENCY_TEST=$(kubectl exec -n "$NAMESPACE" -l app=parts-finder-api,version=canary -- curl -w "%{time_total}" -s -o /dev/null http://localhost:3000/health 2>/dev/null || echo "0")
    LATENCY_P99=$(echo "$LATENCY_TEST * 1000" | bc -l)  # Convert to milliseconds
    
    log "Current metrics - Error rate: ${ERROR_RATE}%, Latency P99: ${LATENCY_P99}ms"
    
    # Check if metrics are within thresholds
    if (( $(echo "$ERROR_RATE > $MAX_ERROR_RATE" | bc -l) )); then
        error "Error rate ${ERROR_RATE}% exceeds threshold ${MAX_ERROR_RATE}%"
        if [[ "$AUTO_PROMOTE" == "true" ]]; then
            log "Initiating automatic rollback due to high error rate"
            ./scripts/canary-rollback.sh --namespace "$NAMESPACE"
            exit 1
        fi
        break
    fi
    
    if (( $(echo "$LATENCY_P99 > $MAX_LATENCY_P99" | bc -l) )); then
        warning "Latency P99 ${LATENCY_P99}ms exceeds threshold ${MAX_LATENCY_P99}ms"
        if [[ "$AUTO_PROMOTE" == "true" ]]; then
            log "Initiating automatic rollback due to high latency"
            ./scripts/canary-rollback.sh --namespace "$NAMESPACE"
            exit 1
        fi
        break
    fi
    
    # Check if we should promote to next stage
    if [[ $STAGE_INDEX -lt ${#PROMOTION_STAGES[@]} ]] && [[ "$AUTO_PROMOTE" == "true" ]]; then
        NEXT_TRAFFIC=${PROMOTION_STAGES[$STAGE_INDEX]}
        log "Promoting canary traffic to ${NEXT_TRAFFIC}%"
        
        if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
            kubectl patch virtualservice parts-finder-api -n "$NAMESPACE" -p "{
              \"spec\": {
                \"http\": [{
                  \"route\": [{
                    \"destination\": {
                      \"host\": \"parts-finder-api.$NAMESPACE.svc.cluster.local\",
                      \"subset\": \"stable\"
                    },
                    \"weight\": $((100 - NEXT_TRAFFIC))
                  }, {
                    \"destination\": {
                      \"host\": \"parts-finder-api.$NAMESPACE.svc.cluster.local\",
                      \"subset\": \"canary\"
                    },
                    \"weight\": $NEXT_TRAFFIC
                  }]
                }]
              }
            }"
        fi
        
        STAGE_INDEX=$((STAGE_INDEX + 1))
        
        # Wait 10 minutes before next promotion
        log "Waiting 10 minutes before next promotion stage..."
        sleep 600
    else
        sleep 30
    fi
done

# Step 5: Final promotion or rollback decision
if [[ $STAGE_INDEX -eq ${#PROMOTION_STAGES[@]} ]] && [[ "$AUTO_PROMOTE" == "true" ]]; then
    log "All canary stages completed successfully, promoting canary to 100%"
    
    # Promote canary to full production
    ./scripts/canary-promote.sh --percentage 100 --namespace "$NAMESPACE"
    
    # Update stable deployment to canary version
    kubectl set image deployment/"$STABLE_DEPLOYMENT" api="$IMAGE" -n "$NAMESPACE"
    kubectl rollout status deployment/"$STABLE_DEPLOYMENT" -n "$NAMESPACE"
    
    # Clean up canary deployment
    kubectl delete deployment "$CANARY_DEPLOYMENT" -n "$NAMESPACE"
    
    success "Canary deployment promoted to full production"
else
    warning "Canary deployment did not complete all stages"
    if [[ "$AUTO_PROMOTE" == "false" ]]; then
        log "Manual promotion required. Current canary traffic: ${INITIAL_TRAFFIC}%"
    fi
fi

# Log deployment summary
CANARY_END_FINAL=$(date +%s)
log "Canary deployment summary:"
log "  Image: $IMAGE"
log "  Stages completed: $STAGE_INDEX/3"
log "  Final traffic: ${INITIAL_TRAFFIC}%"
log "  Duration: $((CANARY_END_FINAL - $(date -d '5 minutes ago' +%s)))s"
log "  Status: $(if [[ $STAGE_INDEX -eq ${#PROMOTION_STAGES[@]} ]]; then echo "PROMOTED"; else echo "PARTIAL"; fi)"

success "Canary deployment process completed"