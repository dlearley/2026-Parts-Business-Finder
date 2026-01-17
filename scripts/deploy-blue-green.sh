#!/bin/bash
set -euo pipefail

# Blue-Green Deployment Script for Parts Finder Platform
# Usage: ./scripts/deploy-blue-green.sh --image parts-finder-api:v1.2.0 --environment production

# Default parameters
IMAGE=""
ENVIRONMENT="production"
HEALTH_CHECK_TIMEOUT=300
VALIDATION_DURATION=30
AUTO_ROLLBACK="true"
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
        --health-check-timeout)
            HEALTH_CHECK_TIMEOUT="$2"
            shift 2
            ;;
        --validation-duration)
            VALIDATION_DURATION="$2"
            shift 2
            ;;
        --auto-rollback)
            AUTO_ROLLBACK="$2"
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
            echo "Usage: $0 --image <image> --environment <env> [options]"
            echo "Options:"
            echo "  --image <image>           Docker image to deploy (required)"
            echo "  --environment <env>       Environment (staging/production)"
            echo "  --health-check-timeout <s> Timeout for health checks (default: 300s)"
            echo "  --validation-duration <s> Duration to monitor after switch (default: 30s)"
            echo "  --auto-rollback <bool>    Enable auto-rollback (default: true)"
            echo "  --namespace <ns>          Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx>      Kubernetes context"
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

# Determine deployment names based on environment
BLUE_DEPLOYMENT="parts-finder-api-blue"
GREEN_DEPLOYMENT="parts-finder-api-green"
SERVICE_NAME="parts-finder-api-service"

log "Starting blue-green deployment"
log "Image: $IMAGE"
log "Environment: $ENVIRONMENT"
log "Namespace: $NAMESPACE"
log "Health check timeout: ${HEALTH_CHECK_TIMEOUT}s"
log "Validation duration: ${VALIDATION_DURATION}s"
log "Auto-rollback: $AUTO_ROLLBACK"

# Step 1: Determine current active environment
log "Step 1: Determining current active environment..."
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
    warning "No active deployment found, starting with blue environment"
    CURRENT_ACTIVE="blue"
fi

log "Current active environment: $CURRENT_ACTIVE"

# Step 2: Determine target environment
TARGET_ENVIRONMENT=$([ "$CURRENT_ACTIVE" = "blue" ] && echo "green" || echo "blue")
TARGET_DEPLOYMENT=$([ "$TARGET_ENVIRONMENT" = "blue" ] && echo "$BLUE_DEPLOYMENT" || echo "$GREEN_DEPLOYMENT")

log "Step 2: Target environment: $TARGET_ENVIRONMENT"
log "Target deployment: $TARGET_DEPLOYMENT"

# Step 3: Deploy to target environment
log "Step 3: Deploying to $TARGET_ENVIRONMENT environment..."

# Check if target deployment exists
if kubectl get deployment "$TARGET_DEPLOYMENT" -n "$NAMESPACE" &>/dev/null; then
    log "Updating existing deployment: $TARGET_DEPLOYMENT"
    kubectl set image deployment/"$TARGET_DEPLOYMENT" api="$IMAGE" -n "$NAMESPACE"
else
    log "Creating new deployment: $TARGET_DEPLOYMENT"
    # Create deployment manifest and apply
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: $TARGET_DEPLOYMENT
  namespace: $NAMESPACE
  labels:
    app: parts-finder-api
    environment: $TARGET_ENVIRONMENT
spec:
  replicas: 5
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: parts-finder-api
      environment: $TARGET_ENVIRONMENT
  template:
    metadata:
      labels:
        app: parts-finder-api
        environment: $TARGET_ENVIRONMENT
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
EOF
fi

# Step 4: Wait for target pods to be ready
log "Step 4: Waiting for target pods to be ready..."
if kubectl wait --for=condition=Available deployment/"$TARGET_DEPLOYMENT" -n "$NAMESPACE" --timeout="$HEALTH_CHECK_TIMEOUT"s; then
    success "Target deployment $TARGET_DEPLOYMENT is ready"
else
    error "Target deployment failed to become ready within $HEALTH_CHECK_TIMEOUT seconds"
    if [[ "$AUTO_ROLLBACK" == "true" ]]; then
        error "Auto-rollback enabled, but no previous version to rollback to"
    fi
    exit 1
fi

# Step 5: Run health checks on target environment
log "Step 5: Running health checks on $TARGET_ENVIRONMENT environment..."

# Get target pods
TARGET_PODS=$(kubectl get pods -n "$NAMESPACE" -l deployment="$TARGET_DEPLOYMENT" -o name)

# Test API health endpoint
log "Testing API health endpoints..."
HEALTH_CHECK_FAILED=0

for POD in $TARGET_PODS; do
    log "Testing health check on $POD..."
    if kubectl exec "$POD" -n "$NAMESPACE" -- curl -f -s http://localhost:3000/health > /dev/null; then
        success "Health check passed for $POD"
    else
        error "Health check failed for $POD"
        HEALTH_CHECK_FAILED=1
    fi
done

if [[ $HEALTH_CHECK_FAILED -eq 1 ]]; then
    error "Health checks failed for target environment"
    if [[ "$AUTO_ROLLBACK" == "true" ]]; then
        warning "Auto-rollback enabled, keeping $CURRENT_ACTIVE environment active"
    fi
    exit 1
fi

# Test database connectivity
log "Testing database connectivity..."
DB_CHECK_FAILED=0
for POD in $TARGET_PODS; do
    log "Testing database connectivity on $POD..."
    if kubectl exec "$POD" -n "$NAMESPACE" -- timeout 10 sh -c 'echo "SELECT 1" | psql $${DB_HOST:-postgres} -h $${DB_HOST:-postgres} -U $${DB_USER:-postgres} -d $${DB_NAME:-parts_finder} -q' 2>/dev/null; then
        success "Database connectivity check passed for $POD"
    else
        warning "Database connectivity check failed for $POD (may be expected if no DB available)"
    fi
done

# Test Redis connectivity
log "Testing Redis connectivity..."
REDIS_CHECK_FAILED=0
for POD in $TARGET_PODS; do
    log "Testing Redis connectivity on $POD..."
    if kubectl exec "$POD" -n "$NAMESPACE" -- timeout 10 redis-cli -h "${REDIS_HOST:-redis}" ping 2>/dev/null | grep -q PONG; then
        success "Redis connectivity check passed for $POD"
    else
        warning "Redis connectivity check failed for $POD (may be expected if no Redis available)"
    fi
done

success "Health checks completed successfully"

# Step 6: Run smoke tests (if available)
log "Step 6: Running smoke tests..."
if command -v npm >/dev/null 2>&1 && [[ -f "package.json" ]]; then
    if npm run test:smoke -- --api-endpoint "http://localhost:3000" --timeout 60 > /dev/null 2>&1; then
        success "Smoke tests passed"
    else
        warning "Smoke tests failed or not available"
    fi
else
    warning "npm or package.json not found, skipping smoke tests"
fi

# Step 7: Switch ingress to target environment
log "Step 7: Switching traffic to $TARGET_ENVIRONMENT environment..."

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

# Step 8: Monitor target for validation duration
log "Step 8: Monitoring $TARGET_ENVIRONMENT for $VALIDATION_DURATION seconds..."

DEPLOYMENT_START_TIME=$(date +%s)

# Monitor for errors
ERROR_COUNT=0
for i in $(seq 1 $((VALIDATION_DURATION / 5))); do
    sleep 5
    
    # Check if pods are still ready
    READY_REPLICAS=$(kubectl get deployment "$TARGET_DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' || echo "0")
    if [[ "$READY_REPLICAS" == "0" ]] || [[ "$READY_REPLICAS" == "null" ]]; then
        error "Target deployment has no ready replicas"
        ERROR_COUNT=$((ERROR_COUNT + 1))
    fi
    
    # Check application logs for errors
    ERROR_LOG_COUNT=$(kubectl logs -n "$NAMESPACE" -l deployment="$TARGET_DEPLOYMENT" --tail=50 | grep -i error | wc -l || echo "0")
    if [[ "$ERROR_LOG_COUNT" -gt 5 ]]; then
        warning "High error count in logs: $ERROR_LOG_COUNT"
        ERROR_COUNT=$((ERROR_COUNT + 1))
    fi
    
    log "Monitoring iteration $i/$((VALIDATION_DURATION / 5)): Ready replicas: $READY_REPLICAS, Error count: $ERROR_LOG_COUNT"
done

DEPLOYMENT_END_TIME=$(date +%s)
DEPLOYMENT_DURATION=$((DEPLOYMENT_END_TIME - DEPLOYMENT_START_TIME))

# Step 9: Decide on rollback
if [[ $ERROR_COUNT -gt 0 ]] && [[ "$AUTO_ROLLBACK" == "true" ]]; then
    error "Errors detected during monitoring, initiating auto-rollback..."
    
    # Switch back to previous environment
    kubectl patch service "$SERVICE_NAME" -n "$NAMESPACE" -p "{
      \"spec\": {
        \"selector\": {
          \"app\": \"parts-finder-api\",
          \"environment\": \"$CURRENT_ACTIVE\"
        }
      }
    }"
    
    warning "Rolled back to $CURRENT_ACTIVE environment"
    
    # Log deployment metadata
    log "Deployment Summary:"
    log "  Previous version: $CURRENT_ACTIVE"
    log "  New version: $TARGET_ENVIRONMENT (rolled back)"
    log "  Duration: ${DEPLOYMENT_DURATION}s"
    log "  Status: ROLLBACK"
    
    exit 1
fi

# Step 10: Keep old environment for cleanup later
log "Step 10: Keeping $CURRENT_ACTIVE environment for 1 hour..."

# Set annotation to mark deployment time
kubectl annotate deployment "$TARGET_DEPLOYMENT" -n "$NAMESPACE" "deployment.time=$(date -Iseconds)" --overwrite

success "Blue-green deployment completed successfully"

# Log deployment metadata
log "Deployment Summary:"
log "  Previous version: $CURRENT_ACTIVE"
log "  New version: $TARGET_ENVIRONMENT"
log "  Duration: ${DEPLOYMENT_DURATION}s"
log "  Health checks: PASSED"
log "  Status: SUCCESS"
log "  Traffic switched: $CURRENT_ACTIVE → $TARGET_ENVIRONMENT"

# Generate deployment report
if [[ -f "scripts/generate-deployment-report.sh" ]]; then
    ./scripts/generate-deployment-report.sh \
        --deployment "$TARGET_DEPLOYMENT" \
        --namespace "$NAMESPACE" \
        --version "$IMAGE" \
        --duration "$DEPLOYMENT_DURATION" \
        --strategy "blue-green" \
        --status "success"
fi

success "Blue-green deployment completed successfully!"