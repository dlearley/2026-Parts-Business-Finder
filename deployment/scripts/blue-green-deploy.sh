#!/bin/bash

# Blue-Green Deployment Script
# Provides zero-downtime deployment with instant rollback capability

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
NAMESPACE="parts-finder"
APP_NAME="parts-finder"
IMAGE_TAG="${1:-latest}"
CURRENT_COLOR="${2:-blue}"
TARGET_COLOR="green"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Blue-Green Deployment${NC}"
echo -e "${BLUE}========================================${NC}"
echo "Namespace: $NAMESPACE"
echo "Image Tag: $IMAGE_TAG"
echo "Current Color: $CURRENT_COLOR"
echo "Target Color: $TARGET_COLOR"
echo ""

# Function to check if deployment is ready
check_deployment_ready() {
    local deployment=$1
    local timeout=${2:-300}  # Default 5 minutes
    local elapsed=0

    echo "Waiting for deployment $deployment to be ready..."

    while [ $elapsed -lt $timeout ]; do
        ready_replicas=$(kubectl get deployment $deployment -n $NAMESPACE -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        desired_replicas=$(kubectl get deployment $deployment -n $NAMESPACE -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "0")

        if [ "$ready_replicas" = "$desired_replicas" ] && [ "$ready_replicas" != "0" ]; then
            echo -e "${GREEN}✓ Deployment $deployment is ready ($ready_replicas/$desired_replicas pods)${NC}"
            return 0
        fi

        echo "  Waiting... ($ready_replicas/$desired_replicas pods ready) [$elapsed/${timeout}s]"
        sleep 10
        elapsed=$((elapsed + 10))
    done

    echo -e "${RED}✗ Deployment $deployment failed to become ready within ${timeout}s${NC}"
    return 1
}

# Function to run health checks
run_health_checks() {
    local service=$1
    echo "Running health checks on $service..."

    local svc_ip=$(kubectl get svc $service -n $NAMESPACE -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    if [ -z "$svc_ip" ]; then
        svc_ip=$(kubectl get svc $service -n $NAMESPACE -o jsonpath='{.spec.clusterIP}')
    fi

    echo "Service IP: $svc_ip"

    # Check health endpoint
    for i in {1..10}; do
        if curl -s -f "http://${svc_ip}/health" > /dev/null 2>&1; then
            echo -e "${GREEN}✓ Health check passed${NC}"
            return 0
        fi
        echo "  Health check attempt $i/10 failed, retrying..."
        sleep 2
    done

    echo -e "${RED}✗ Health check failed${NC}"
    return 1
}

# Step 1: Build and push new image
echo -e "${YELLOW}Step 1: Deploying new image to $TARGET_COLOR environment${NC}"
kubectl set image deployment/${APP_NAME}-${TARGET_COLOR} \
    parts-finder=parts-finder-api:${IMAGE_TAG} \
    -n $NAMESPACE || {
    echo -e "${RED}Failed to update deployment image${NC}"
    exit 1
}

# Step 2: Wait for target deployment to be ready
echo -e "${YELLOW}Step 2: Waiting for $TARGET_COLOR deployment to be ready${NC}"
check_deployment_ready "${APP_NAME}-${TARGET_COLOR}" || {
    echo -e "${RED}Failed to deploy to $TARGET_COLOR environment${NC}"
    exit 1
}

# Step 3: Run smoke tests on target environment
echo -e "${YELLOW}Step 3: Running smoke tests on $TARGET_COLOR environment${NC}"
run_health_checks "${APP_NAME}-${TARGET_COLOR}-svc" || {
    echo -e "${YELLOW}Health checks failed, keeping $CURRENT_COLOR active${NC}"
    exit 0
}

# Step 4: Run full test suite (if available)
if [ -f "./performance-testing/scripts/run-smoke-tests.sh" ]; then
    echo -e "${YELLOW}Step 4: Running full test suite on $TARGET_COLOR${NC}"
    ./performance-testing/scripts/run-smoke-tests.sh || {
        echo -e "${YELLOW}Tests failed, keeping $CURRENT_COLOR active${NC}"
        exit 0
    }
fi

# Step 5: Switch traffic to target color
echo -e "${YELLOW}Step 5: Switching traffic from $CURRENT_COLOR to $TARGET_COLOR${NC}"
kubectl patch svc ${APP_NAME}-svc -n $NAMESPACE -p '{"spec":{"selector":{"version":"'"${TARGET_COLOR}"'"}}}' || {
    echo -e "${RED}Failed to switch traffic${NC}"
    exit 1
}

echo -e "${GREEN}✓ Traffic switched to $TARGET_COLOR${NC}"

# Step 6: Verify traffic switch
echo -e "${YELLOW}Step 6: Verifying traffic switch${NC}"
sleep 5
run_health_checks "${APP_NAME}-svc" || {
    echo -e "${RED}Health check failed after traffic switch, rolling back${NC}"
    kubectl patch svc ${APP_NAME}-svc -n $NAMESPACE -p '{"spec":{"selector":{"version":"'"${CURRENT_COLOR}"'"}}}'
    exit 1
}

# Step 7: Monitor for issues
echo -e "${YELLOW}Step 7: Monitoring for issues (60 seconds)${NC}"
for i in {1..6}; do
    echo "  Monitoring... ($i/6)"
    if ! run_health_checks "${APP_NAME}-svc"; then
        echo -e "${YELLOW}Issue detected, rolling back to $CURRENT_COLOR${NC}"
        kubectl patch svc ${APP_NAME}-svc -n $NAMESPACE -p '{"spec":{"selector":{"version":"'"${CURRENT_COLOR}"'"}}}'
        exit 1
    fi
    sleep 10
done

# Deployment successful
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✓ Deployment Successful!${NC}"
echo -e "${GREEN}========================================${NC}"
echo "Traffic is now routed to: $TARGET_COLOR"
echo "Previous version: $CURRENT_COLOR (available for rollback)"
echo ""

# Show current state
echo "Current deployment status:"
kubectl get deployments -n $NAMESPACE -l app=$APP_NAME -o wide
echo ""
echo "Current services:"
kubectl get svc -n $NAMESPACE -l app=$APP_NAME

exit 0
