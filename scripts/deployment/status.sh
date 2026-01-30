#!/bin/bash

# Parts Business Finder - Deployment Status Script
# Usage: ./status.sh <environment>

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

usage() {
    echo "Usage: $0 <environment>"
    echo ""
    echo "Environments:"
    echo "  staging      - Check staging environment"
    echo "  production   - Check production environment"
    echo "  all          - Check all environments"
}

print_header() {
    echo -e "${BLUE}============================================${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}============================================${NC}"
}

print_status() {
    local label=$1
    local status=$2
    
    if [ "$status" = "ok" ] || [ "$status" = "Running" ] || [ "$status" = "True" ]; then
        echo -e "  ${label}: ${GREEN}${status}${NC}"
    elif [ "$status" = "warning" ]; then
        echo -e "  ${label}: ${YELLOW}${status}${NC}"
    else
        echo -e "  ${label}: ${RED}${status}${NC}"
    fi
}

check_environment() {
    local env=$1
    
    print_header "${env^^} Environment Status"
    
    echo ""
    echo "Deployments:"
    kubectl get deployments -n "${env}" 2>/dev/null | while read line; do
        echo "  $line"
    done
    
    echo ""
    echo "Pods:"
    kubectl get pods -n "${env}" -o wide 2>/dev/null | while read line; do
        echo "  $line"
    done
    
    echo ""
    echo "Services:"
    kubectl get services -n "${env}" 2>/dev/null | while read line; do
        echo "  $line"
    done
    
    echo ""
    echo "Recent Events:"
    kubectl get events -n "${env}" --sort-by='.lastTimestamp' 2>/dev/null | tail -10 | while read line; do
        echo "  $line"
    done
    
    echo ""
    echo "Current Version:"
    local version=$(kubectl get deployment parts-api -n "${env}" \
        -o jsonpath='{.spec.template.spec.containers[0].image}' 2>/dev/null | sed 's/.*://')
    echo "  parts-api: ${version:-N/A}"
    
    echo ""
    echo "Health Check:"
    local endpoint
    if [ "$env" = "production" ]; then
        endpoint="https://api.parts-finder.com/health"
    else
        endpoint="https://api.staging.parts-finder.com/health"
    fi
    
    if curl -sf "${endpoint}" > /dev/null 2>&1; then
        print_status "API Health" "ok"
    else
        print_status "API Health" "FAILED"
    fi
    
    echo ""
}

# Parse arguments
ENVIRONMENT=""

case "${1:-}" in
    staging|production)
        ENVIRONMENT="$1"
        ;;
    all)
        check_environment "staging"
        echo ""
        check_environment "production"
        exit 0
        ;;
    --help|-h)
        usage
        exit 0
        ;;
    *)
        usage
        exit 1
        ;;
esac

check_environment "${ENVIRONMENT}"
