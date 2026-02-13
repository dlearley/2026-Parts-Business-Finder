#!/bin/bash
# Blue-Green Deployment Script
# Usage: ./deploy-blue-green.sh --image <image> --environment <blue|green> [--health-check-timeout <seconds>]

set -e

# Default values
IMAGE=""
ENVIRONMENT=""
HEALTH_CHECK_TIMEOUT=300
NAMESPACE="parts-finder"

# Parse arguments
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
    --namespace)
      NAMESPACE="$2"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

# Validate required arguments
if [ -z "$IMAGE" ] || [ -z "$ENVIRONMENT" ]; then
  echo "Usage: $0 --image <image> --environment <blue|green> [--health-check-timeout <seconds>]"
  exit 1
fi

if [ "$ENVIRONMENT" != "blue" ] && [ "$ENVIRONMENT" != "green" ]; then
  echo "Environment must be 'blue' or 'green'"
  exit 1
fi

echo "🚀 Blue-Green Deployment"
echo "========================"
echo "Image: $IMAGE"
echo "Environment: $ENVIRONMENT"
echo "Namespace: $NAMESPACE"
echo "Health Check Timeout: ${HEALTH_CHECK_TIMEOUT}s"
echo "Timestamp: $(date)"
echo ""

# Get current environment
CURRENT_ENV=$(kubectl get svc parts-finder-api -n $NAMESPACE -o jsonpath='{.spec.selector.environment}' 2>/dev/null || echo "unknown")
echo "Current active environment: $CURRENT_ENV"

if [ "$CURRENT_ENV" = "$ENVIRONMENT" ]; then
  echo "⚠️  Warning: $ENVIRONMENT is already the active environment"
  read -p "Continue anyway? (yes/no): " confirm
  if [ "$confirm" != "yes" ]; then
    echo "Deployment cancelled"
    exit 0
  fi
fi

# Deploy to target environment
echo ""
echo "Deploying to $ENVIRONMENT environment..."
kubectl set image deployment/parts-finder-api-$ENVIRONMENT \
  api=$IMAGE \
  -n $NAMESPACE

# Wait for rollout
echo ""
echo "Waiting for rollout to complete (timeout: ${HEALTH_CHECK_TIMEOUT}s)..."
if ! kubectl rollout status deployment/parts-finder-api-$ENVIRONMENT \
  -n $NAMESPACE \
  --timeout=${HEALTH_CHECK_TIMEOUT}s; then
  echo "❌ Rollout failed or timed out"
  echo "Check status with: kubectl get pods -n $NAMESPACE"
  exit 1
fi

# Verify pods are running
echo ""
echo "Verifying pod status..."
RUNNING_PODS=$(kubectl get pods -n $NAMESPACE \
  -l environment=$ENVIRONMENT \
  --field-selector=status.phase=Running \
  --no-headers 2>/dev/null | wc -l)

if [ "$RUNNING_PODS" -eq 0 ]; then
  echo "❌ No pods running in $ENVIRONMENT environment"
  exit 1
fi

echo "✅ $RUNNING_PODS pod(s) running in $ENVIRONMENT environment"

# Run health checks on target environment
echo ""
echo "Running health checks on $ENVIRONMENT..."

# Port-forward for testing
echo "Setting up port-forward..."
kubectl port-forward deployment/parts-finder-api-$ENVIRONMENT 8080:3000 -n $NAMESPACE &
PF_PID=$!
sleep 5

cleanup() {
  kill $PF_PID 2>/dev/null || true
}
trap cleanup EXIT

# Test health endpoint
echo "Testing health endpoint..."
HEALTH_RETRIES=0
HEALTH_MAX_RETRIES=10

while [ $HEALTH_RETRIES -lt $HEALTH_MAX_RETRIES ]; do
  if curl -sf http://localhost:8080/health > /dev/null 2>&1; then
    echo "✅ Health check passed"
    break
  fi
  HEALTH_RETRIES=$((HEALTH_RETRIES + 1))
  echo "  Retry $HEALTH_RETRIES/$HEALTH_MAX_RETRIES..."
  sleep 5
done

if [ $HEALTH_RETRIES -eq $HEALTH_MAX_RETRIES ]; then
  echo "❌ Health check failed after $HEALTH_MAX_RETRIES retries"
  exit 1
fi

# Test version endpoint
echo "Testing version endpoint..."
VERSION=$(curl -sf http://localhost:8080/version 2>/dev/null | jq -r '.version // "unknown"')
echo "  Version: $VERSION"

# Switch traffic
echo ""
echo "Switching traffic to $ENVIRONMENT..."
kubectl patch svc parts-finder-api -n $NAMESPACE \
  --type merge \
  -p "{\"spec\":{\"selector\":{\"environment\":\"$ENVIRONMENT\"}}}"

# Wait for traffic switch
echo ""
echo "Waiting for traffic switch (30s)..."
sleep 30

# Verify traffic switch
echo ""
echo "Verifying traffic switch..."
EXTERNAL_VERSION=$(curl -sf https://api.parts-finder.com/version 2>/dev/null | jq -r '.version // "unknown"')
echo "  External version: $EXTERNAL_VERSION"

if [ "$EXTERNAL_VERSION" = "$VERSION" ]; then
  echo "✅ Traffic successfully switched to $ENVIRONMENT"
else
  echo "⚠️  Version mismatch detected"
  echo "  Expected: $VERSION"
  echo "  Got: $EXTERNAL_VERSION"
fi

echo ""
echo "========================"
echo "✅ Blue-green deployment complete!"
echo ""
echo "Summary:"
echo "  - Image: $IMAGE"
echo "  - Environment: $ENVIRONMENT"
echo "  - Active: $ENVIRONMENT"
echo "  - Previous: $CURRENT_ENV"
echo ""
echo "Next steps:"
echo "  - Monitor metrics for 15 minutes"
echo "  - If issues, run: ./rollback-blue-green.sh"
echo ""
