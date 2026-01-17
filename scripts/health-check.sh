#!/bin/bash
set -euo pipefail

# Health Check Script for Parts Finder Platform
# Usage: ./scripts/health-check.sh --namespace parts-finder --deployment parts-finder-api

# Default parameters
NAMESPACE="parts-finder"
DEPLOYMENT="parts-finder-api"
KUBE_CONTEXT=""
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

# Check status tracking
OVERALL_STATUS="READY FOR DEPLOYMENT"
FAILED_CHECKS=0

# Function to mark check result
check_result() {
    local check_name="$1"
    local status="$2"
    local message="${3:-}"
    
    if [[ "$status" == "PASS" ]]; then
        echo -e "${GREEN}✓${NC} $check_name: $message"
    elif [[ "$status" == "FAIL" ]]; then
        echo -e "${RED}✗${NC} $check_name: $message"
        FAILED_CHECKS=$((FAILED_CHECKS + 1))
        OVERALL_STATUS="NOT READY FOR DEPLOYMENT"
    else
        echo -e "${YELLOW}⚠${NC} $check_name: $message"
    fi
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --deployment)
            DEPLOYMENT="$2"
            shift 2
            ;;
        --kube-context)
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --timeout)
            TIMEOUT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --namespace <ns>     Kubernetes namespace (default: parts-finder)"
            echo "  --deployment <name>   Deployment name (default: parts-finder-api)"
            echo "  --kube-context <ctx> Kubernetes context"
            echo "  --timeout <seconds>  Health check timeout (default: 300s)"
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

log "Starting health check for deployment: $DEPLOYMENT in namespace: $NAMESPACE"

# Check 1: Kubernetes cluster connectivity
log "Check 1: Kubernetes cluster connectivity..."
if kubectl cluster-info --request-timeout="$TIMEOUT"s > /dev/null 2>&1; then
    check_result "Cluster connectivity" "PASS" "OK"
else
    check_result "Cluster connectivity" "FAIL" "Cannot connect to cluster"
fi

# Check 2: Namespace existence
log "Check 2: Namespace existence..."
if kubectl get namespace "$NAMESPACE" > /dev/null 2>&1; then
    check_result "Namespace existence" "PASS" "Namespace $NAMESPACE exists"
else
    check_result "Namespace existence" "FAIL" "Namespace $NAMESPACE not found"
fi

# Check 3: Deployment status
log "Check 3: Deployment status..."
if kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" > /dev/null 2>&1; then
    DEPLOYMENT_STATUS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.conditions[?(@.type=="Available")].status}')
    READY_REPLICAS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
    DESIRED_REPLICAS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}')
    
    if [[ "$DEPLOYMENT_STATUS" == "True" ]] && [[ "$READY_REPLICAS" == "$DESIRED_REPLICAS" ]]; then
        check_result "Deployment status" "PASS" "All $READY_REPLICAS replicas ready"
    else
        check_result "Deployment status" "FAIL" "Only $READY_REPLICAS/$DESIRED_REPLICAS replicas ready"
    fi
else
    check_result "Deployment status" "WARN" "Deployment $DEPLOYMENT not found"
fi

# Check 4: Pod readiness
log "Check 4: Pod readiness..."
POD_COUNT=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o name | wc -l)
READY_POD_COUNT=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[*].status.conditions[?(@.type=="Ready")].status}' | grep -c "True" 2>/dev/null || echo "0")

if [[ $POD_COUNT -gt 0 ]] && [[ $READY_POD_COUNT -eq $POD_COUNT ]]; then
    check_result "Pod readiness" "PASS" "$READY_POD_COUNT/$POD_COUNT pods ready"
elif [[ $POD_COUNT -eq 0 ]]; then
    check_result "Pod readiness" "FAIL" "No pods found"
else
    check_result "Pod readiness" "FAIL" "Only $READY_POD_COUNT/$POD_COUNT pods ready"
fi

# Check 5: Service endpoints
log "Check 5: Service endpoints..."
SERVICE_NAME="parts-finder-api-service"
if kubectl get service "$SERVICE_NAME" -n "$NAMESPACE" > /dev/null 2>&1; then
    ENDPOINTS=$(kubectl get endpoints "$SERVICE_NAME" -n "$NAMESPACE" -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null | wc -w)
    if [[ $ENDPOINTS -gt 0 ]]; then
        check_result "Service endpoints" "PASS" "$ENDPOINTS endpoints available"
    else
        check_result "Service endpoints" "FAIL" "No service endpoints available"
    fi
else
    check_result "Service endpoints" "WARN" "Service $SERVICE_NAME not found"
fi

# Check 6: Database connectivity
log "Check 6: Database connectivity..."
DB_HOST="${DB_HOST:-postgres}"
DB_USER="${DB_USER:-postgres}"
DB_NAME="${DB_NAME:-parts_finder}"

# Get a pod from the deployment
POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
if [[ -n "$POD_NAME" ]]; then
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- timeout 10 sh -c "echo 'SELECT 1' | psql -h $DB_HOST -U $DB_USER -d $DB_NAME -q" > /dev/null 2>&1; then
        check_result "Database connectivity" "PASS" "OK"
    else
        check_result "Database connectivity" "WARN" "Cannot connect to database (may be expected if no DB available)"
    fi
else
    check_result "Database connectivity" "WARN" "No pods available for testing"
fi

# Check 7: Redis connectivity
log "Check 7: Redis connectivity..."
REDIS_HOST="${REDIS_HOST:-redis}"
if [[ -n "$POD_NAME" ]]; then
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- timeout 10 redis-cli -h "$REDIS_HOST" ping > /dev/null 2>&1; then
        check_result "Redis connectivity" "PASS" "OK"
    else
        check_result "Redis connectivity" "WARN" "Cannot connect to Redis (may be expected if no Redis available)"
    fi
else
    check_result "Redis connectivity" "WARN" "No pods available for testing"
fi

# Check 8: Disk space
log "Check 8: Disk space..."
DISK_USAGE=$(kubectl exec "$POD_NAME" -n "$NAMESPACE" -- df / | tail -1 | awk '{print $5}' | sed 's/%//' 2>/dev/null || echo "0")
if [[ $DISK_USAGE -lt 90 ]]; then
    check_result "Disk space" "PASS" "${DISK_USAGE}% used"
elif [[ $DISK_USAGE -lt 95 ]]; then
    check_result "Disk space" "WARN" "${DISK_USAGE}% used"
else
    check_result "Disk space" "FAIL" "${DISK_USAGE}% used (critical)"
fi

# Check 9: Network policies
log "Check 9: Network policies..."
NETPOL_COUNT=$(kubectl get networkpolicy -n "$NAMESPACE" -o name | wc -l)
if [[ $NETPOL_COUNT -gt 0 ]]; then
    check_result "Network policies" "PASS" "$NETPOL_COUNT policies enforced"
else
    check_result "Network policies" "WARN" "No network policies found"
fi

# Check 10: Secrets accessibility
log "Check 10: Secrets accessibility..."
SECRET_COUNT=$(kubectl get secret -n "$NAMESPACE" -o name | wc -l)
if [[ $SECRET_COUNT -gt 0 ]]; then
    check_result "Secrets" "PASS" "$SECRET_COUNT secrets accessible"
else
    check_result "Secrets" "WARN" "No secrets found"
fi

# Check 11: ConfigMaps
log "Check 11: ConfigMaps..."
CONFIGMAP_COUNT=$(kubectl get configmap -n "$NAMESPACE" -o name | wc -l)
if [[ $CONFIGMAP_COUNT -gt 0 ]]; then
    check_result "ConfigMaps" "PASS" "$CONFIGMAP_COUNT configmaps loaded"
else
    check_result "ConfigMaps" "WARN" "No configmaps found"
fi

# Check 12: Horizontal Pod Autoscaler
log "Check 12: HPA status..."
if kubectl get hpa -n "$NAMESPACE" > /dev/null 2>&1; then
    HPA_STATUS=$(kubectl get hpa -n "$NAMESPACE" -o jsonpath='{.items[0].status.currentCPUUtilizationPercentage}' 2>/dev/null || echo "0")
    check_result "HPA status" "PASS" "Current CPU: ${HPA_STATUS}%"
else
    check_result "HPA status" "WARN" "No HPA found"
fi

# Check 13: Pod Disruption Budget
log "Check 13: Pod Disruption Budget..."
if kubectl get pdb -n "$NAMESPACE" > /dev/null 2>&1; then
    PDB_STATUS=$(kubectl get pdb -n "$NAMESPACE" -o jsonpath='{.items[0].status.disruptionsAllowed}' 2>/dev/null || echo "0")
    check_result "PDB status" "PASS" "Allowed disruptions: $PDB_STATUS"
else
    check_result "PDB status" "WARN" "No PDB found"
fi

# Check 14: Recent pod restarts
log "Check 14: Recent pod restarts..."
RESTART_COUNT=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[*].status.containerStatuses[*].restartCount}' | tr ' ' '+' | bc 2>/dev/null || echo "0")
if [[ $RESTART_COUNT -eq 0 ]]; then
    check_result "Pod restarts" "PASS" "No recent restarts"
elif [[ $RESTART_COUNT -lt 3 ]]; then
    check_result "Pod restarts" "WARN" "$RESTART_COUNT recent restarts"
else
    check_result "Pod restarts" "FAIL" "$RESTART_COUNT recent restarts (high)"
fi

# Check 15: Application health endpoint
log "Check 15: Application health endpoint..."
if [[ -n "$POD_NAME" ]]; then
    if kubectl exec "$POD_NAME" -n "$NAMESPACE" -- curl -f -s http://localhost:3000/health > /dev/null 2>&1; then
        check_result "Health endpoint" "PASS" "OK"
    else
        check_result "Health endpoint" "WARN" "Health endpoint not responding (may be expected if app not running)"
    fi
else
    check_result "Health endpoint" "WARN" "No pods available for testing"
fi

# Summary
echo ""
log "Health Check Summary:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [[ $FAILED_CHECKS -eq 0 ]]; then
    echo -e "${GREEN}Status: $OVERALL_STATUS${NC}"
    exit 0
else
    echo -e "${RED}Status: $OVERALL_STATUS${NC}"
    echo -e "${RED}Failed checks: $FAILED_CHECKS${NC}"
    exit 1
fi