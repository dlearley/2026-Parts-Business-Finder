#!/bin/bash

# Canary Deployment Script
# Gradual traffic rollout with automatic rollback on issues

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
STABLE_REPLICAS="${2:-6}"
INITIAL_CANARY_REPLICAS="${3:-1}"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Canary Deployment${NC}"
echo -e "${BLUE}========================================${NC}"
echo "Namespace: $NAMESPACE"
echo "Image Tag: $IMAGE_TAG"
echo "Stable Replicas: $STABLE_REPLICAS"
echo "Initial Canary Replicas: $INITIAL_CANARY_REPLICAS"
echo ""

# Function to get canary error rate
get_canary_error_rate() {
    local rate=$(kubectl exec -n $NAMESPACE $(kubectl get pod -n $NAMESPACE -l track=canary -o jsonpath='{.items[0].metadata.name}') -- \
        curl -s 'http://localhost:8080/metrics' 2>/dev/null | \
        grep 'http_requests_total{status!~"2.."}' | \
        awk '{sum+=$2} END {print sum+0}')
    echo $rate
}

# Function to get canary latency (P95)
get_canary_latency() {
    local latency=$(kubectl exec -n $NAMESPACE $(kubectl get pod -n $NAMESPACE -l track=canary -o jsonpath='{.items[0].metadata.name}') -- \
        curl -s 'http://localhost:8080/metrics' 2>/dev/null | \
        grep 'http_request_duration_seconds_bucket{le="0.5"}' | \
        awk '{print $2}')
    echo $latency
}

# Function to check canary health
check_canary_health() {
    echo "Checking canary health..."
    local timeout=120
    local elapsed=0

    while [ $elapsed -lt $timeout ]; do
        local ready=$(kubectl get deployment ${APP_NAME}-canary -n $NAMESPACE -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")

        if [ "$ready" = "$INITIAL_CANARY_REPLICAS" ]; then
            echo -e "${GREEN}✓ Canary deployment is healthy ($ready pods ready)${NC}"
            return 0
        fi

        echo "  Waiting for canary to be healthy... ($ready/$INITIAL_CANARY_REPLICAS) [$elapsed/${timeout}s]"
        sleep 5
        elapsed=$((elapsed + 5))
    done

    echo -e "${RED}✗ Canary deployment failed to become healthy${NC}"
    return 1
}

# Function to update canary weight
update_canary_weight() {
    local weight=$1
    local canary_replicas=$2

    echo "Updating canary weight to $weight% (replicas: $canary_replicas)"

    kubectl scale deployment ${APP_NAME}-canary -n $NAMESPACE --replicas=$canary_replicas || {
        echo -e "${RED}Failed to scale canary deployment${NC}"
        return 1
    }

    # Update Nginx ingress annotation
    kubectl patch ingress ${APP_NAME}-canary-ingress -n $NAMESPACE -p '{"metadata":{"annotations":{"nginx.ingress.kubernetes.io/canary-weight":"'"${weight}"'"}}}' || {
        echo -e "${YELLOW}Warning: Failed to update ingress weight, may need manual update${NC}"
    }

    sleep 10
    echo -e "${GREEN}✓ Canary weight updated to $weight%${NC}"
}

# Function to rollback canary
rollback_canary() {
    echo -e "${RED}Rolling back canary deployment...${NC}"

    kubectl scale deployment ${APP_NAME}-canary -n $NAMESPACE --replicas=0 || true

    kubectl patch ingress ${APP_NAME}-canary-ingress -n $NAMESPACE -p '{"metadata":{"annotations":{"nginx.ingress.kubernetes.io/canary-weight":"0"}}}' || true

    echo -e "${YELLOW}✓ Canary rolled back, all traffic to stable${NC}"
    exit 1
}

# Step 1: Deploy canary with initial replica count
echo -e "${YELLOW}Step 1: Deploying canary with $INITIAL_CANARY_REPLICAS replicas${NC}"
kubectl set image deployment/${APP_NAME}-canary parts-finder=parts-finder-api:${IMAGE_TAG} -n $NAMESPACE || {
    echo -e "${RED}Failed to update canary image${NC}"
    exit 1
}

kubectl scale deployment ${APP_NAME}-canary -n $NAMESPACE --replicas=$INITIAL_CANARY_REPLICAS || {
    echo -e "${RED}Failed to scale canary deployment${NC}"
    exit 1
}

# Step 2: Wait for canary to be healthy
echo -e "${YELLOW}Step 2: Waiting for canary to be healthy${NC}"
check_canary_health || {
    echo -e "${RED}Canary failed to become healthy${NC}"
    rollback_canary
}

# Step 3: Monitor canary at 5% traffic
echo -e "${YELLOW}Step 3: Monitoring canary at 5% traffic (2 minutes)${NC}"
update_canary_weight 5 $INITIAL_CANARY_REPLICAS

for i in {1..12}; do
    echo "  Monitoring... ($i/12 checks)"
    local error_rate=$(get_canary_error_rate)
    local latency=$(get_canary_latency)

    echo "  Error rate: $error_rate, Latency: ${latency}s"

    # Rollback if error rate > 5%
    if [ "$error_rate" -gt 5 ]; then
        echo -e "${RED}Canary error rate too high ($error_rate%)${NC}"
        rollback_canary
    fi

    sleep 10
done

# Step 4: Increase to 25% traffic
echo -e "${YELLOW}Step 4: Increasing to 25% traffic${NC}"
update_canary_weight 25 3

echo -e "${YELLOW}Monitoring canary at 25% traffic (2 minutes)${NC}"
for i in {1..12}; do
    echo "  Monitoring... ($i/12 checks)"
    local error_rate=$(get_canary_error_rate)

    if [ "$error_rate" -gt 5 ]; then
        echo -e "${RED}Canary error rate too high at 25% ($error_rate%)${NC}"
        rollback_canary
    fi

    sleep 10
done

# Step 5: Increase to 50% traffic
echo -e "${YELLOW}Step 5: Increasing to 50% traffic${NC}"
update_canary_weight 50 6

echo -e "${YELLOW}Monitoring canary at 50% traffic (2 minutes)${NC}"
for i in {1..12}; do
    echo "  Monitoring... ($i/12 checks)"
    local error_rate=$(get_canary_error_rate)

    if [ "$error_rate" -gt 5 ]; then
        echo -e "${RED}Canary error rate too high at 50% ($error_rate%)${NC}"
        rollback_canary
    fi

    sleep 10
done

# Step 6: Increase to 100% traffic
echo -e "${YELLOW}Step 6: Increasing to 100% traffic (full rollout)${NC}"
update_canary_weight 100 $STABLE_REPLICAS

echo -e "${YELLOW}Monitoring canary at 100% traffic (2 minutes)${NC}"
for i in {1..12}; do
    echo "  Monitoring... ($i/12 checks)"
    local error_rate=$(get_canary_error_rate)

    if [ "$error_rate" -gt 5 ]; then
        echo -e "${RED}Canary error rate too high at 100% ($error_rate%)${NC}"
        rollback_canary
    fi

    sleep 10
done

# Step 7: Promote canary to stable
echo -e "${YELLOW}Step 7: Promoting canary to stable${NC}"
kubectl set image deployment/${APP_NAME}-stable parts-finder=parts-finder-api:${IMAGE_TAG} -n $NAMESPACE || {
    echo -e "${RED}Failed to promote canary to stable${NC}"
    exit 1
}

kubectl scale deployment ${APP_NAME}-canary -n $NAMESPACE --replicas=0 || true
kubectl patch ingress ${APP_NAME}-canary-ingress -n $NAMESPACE -p '{"metadata":{"annotations":{"nginx.ingress.kubernetes.io/canary-weight":"0"}}}' || true

echo -e "${GREEN}✓ Canary successfully promoted to stable${NC}"

# Deployment successful
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✓ Canary Deployment Successful!${NC}"
echo -e "${GREEN}========================================${NC}"
echo "All traffic now on version: $IMAGE_TAG"
echo ""

exit 0
