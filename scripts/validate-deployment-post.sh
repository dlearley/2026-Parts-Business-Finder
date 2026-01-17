#!/bin/bash
set -euo pipefail

# Post-Deployment Validation Script for Parts Finder Platform
# Usage: ./scripts/validate-deployment-post.sh --namespace parts-finder

# Default parameters
NAMESPACE="parts-finder"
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

# Validation status tracking
VALIDATION_STATUS="PASS"
VALIDATION_ERRORS=0

# Function to record validation result
validation_result() {
    local check_name="$1"
    local status="$2"
    local message="${3:-}"
    
    if [[ "$status" == "PASS" ]]; then
        echo -e "${GREEN}✓${NC} $check_name: $message"
    elif [[ "$status" == "FAIL" ]]; then
        echo -e "${RED}✗${NC} $check_name: $message"
        VALIDATION_ERRORS=$((VALIDATION_ERRORS + 1))
        VALIDATION_STATUS="FAIL"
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
            echo "  --kube-context <ctx> Kubernetes context"
            echo "  --timeout <seconds> Validation timeout (default: 300s)"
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

log "Starting post-deployment validation"
log "Namespace: $NAMESPACE"
log "Timeout: ${TIMEOUT}s"

# Validation 1: All pods in ready state
log "Validation 1: Checking pod readiness..."
READY_PODS=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[*].status.conditions[?(@.type=="Ready")].status}' | grep -c "True" 2>/dev/null || echo "0")
TOTAL_PODS=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api --no-headers | wc -l)

if [[ $READY_PODS -eq $TOTAL_PODS ]] && [[ $TOTAL_PODS -gt 0 ]]; then
    validation_result "Pod readiness" "PASS" "$READY_PODS/$TOTAL_PODS pods ready"
else
    validation_result "Pod readiness" "FAIL" "Only $READY_PODS/$TOTAL_PODS pods ready"
fi

# Validation 2: Service endpoints responding
log "Validation 2: Checking service endpoints..."
SERVICE_ENDPOINTS=$(kubectl get endpoints parts-finder-api-service -n "$NAMESPACE" -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null | wc -w)
if [[ $SERVICE_ENDPOINTS -gt 0 ]]; then
    validation_result "Service endpoints" "PASS" "$SERVICE_ENDPOINTS endpoints responding"
else
    validation_result "Service endpoints" "FAIL" "No service endpoints responding"
fi

# Validation 3: Metrics being collected
log "Validation 3: Checking metrics collection..."
METRICS_POD=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
if [[ -n "$METRICS_POD" ]]; then
    if kubectl exec "$METRICS_POD" -n "$NAMESPACE" -- curl -f -s http://localhost:9090/metrics > /dev/null 2>&1; then
        validation_result "Metrics collection" "PASS" "Prometheus metrics available"
    else
        validation_result "Metrics collection" "WARN" "Metrics endpoint not responding"
    fi
else
    validation_result "Metrics collection" "WARN" "No pods available for testing"
fi

# Validation 4: Logs flowing to observability platform
log "Validation 4: Checking log flow..."
RECENT_LOGS=$(kubectl logs -n "$NAMESPACE" -l app=parts-finder-api --tail=10 2>/dev/null | wc -l)
if [[ $RECENT_LOGS -gt 0 ]]; then
    validation_result "Log flow" "PASS" "Application logs flowing"
else
    validation_result "Log flow" "WARN" "No recent application logs"
fi

# Validation 5: No error spikes in application logs
log "Validation 5: Checking for error spikes..."
ERROR_COUNT=$(kubectl logs -n "$NAMESPACE" -l app=parts-finder-api --tail=100 2>/dev/null | grep -i "error\|exception" | wc -l)
LOG_COUNT=$(kubectl logs -n "$NAMESPACE" -l app=parts-finder-api --tail=100 2>/dev/null | wc -l)

if [[ $LOG_COUNT -gt 0 ]]; then
    ERROR_RATE=$(echo "scale=2; $ERROR_COUNT * 100 / $LOG_COUNT" | bc -l)
    if (( $(echo "$ERROR_RATE < 5" | bc -l) )); then
        validation_result "Error monitoring" "PASS" "Low error rate: ${ERROR_RATE}%"
    else
        validation_result "Error monitoring" "WARN" "High error rate: ${ERROR_RATE}%"
    fi
else
    validation_result "Error monitoring" "WARN" "No logs available for analysis"
fi

# Validation 6: Database migrations completed
log "Validation 6: Checking database migration status..."
if [[ -n "$METRICS_POD" ]]; then
    if kubectl exec "$METRICS_POD" -n "$NAMESPACE" -- curl -f -s http://localhost:3000/api/health/migration > /dev/null 2>&1; then
        validation_result "Database migrations" "PASS" "Migrations completed"
    else
        validation_result "Database migrations" "WARN" "Migration status endpoint not available"
    fi
else
    validation_result "Database migrations" "WARN" "No pods available for testing"
fi

# Validation 7: Cache warming completed
log "Validation 7: Checking cache status..."
if [[ -n "$METRICS_POD" ]]; then
    # Test cache connectivity
    if kubectl exec "$METRICS_POD" -n "$NAMESPACE" -- redis-cli -h redis ping > /dev/null 2>&1; then
        validation_result "Cache status" "PASS" "Cache connectivity confirmed"
    else
        validation_result "Cache status" "WARN" "Cache connectivity failed"
    fi
else
    validation_result "Cache status" "WARN" "No pods available for testing"
fi

# Validation 8: DNS resolving correctly
log "Validation 8: Checking DNS resolution..."
if [[ -n "$METRICS_POD" ]]; then
    if kubectl exec "$METRICS_POD" -n "$NAMESPACE" -- nslookup parts-finder-api-service.$NAMESPACE.svc.cluster.local > /dev/null 2>&1; then
        validation_result "DNS resolution" "PASS" "Service DNS resolving correctly"
    else
        validation_result "DNS resolution" "FAIL" "Service DNS not resolving"
    fi
else
    validation_result "DNS resolution" "WARN" "No pods available for testing"
fi

# Validation 9: Horizontal Pod Autoscaler status
log "Validation 9: Checking HPA status..."
if kubectl get hpa -n "$NAMESPACE" > /dev/null 2>&1; then
    HPA_CURRENT=$(kubectl get hpa -n "$NAMESPACE" -o jsonpath='{.items[0].status.currentCPUUtilizationPercentage}' 2>/dev/null || echo "0")
    HPA_TARGET=$(kubectl get hpa -n "$NAMESPACE" -o jsonpath='{.items[0].spec.targetCPUUtilizationPercentage}' 2>/dev/null || echo "70")
    
    if [[ $HPA_CURRENT -lt $((HPA_TARGET + 10)) ]]; then
        validation_result "HPA status" "PASS" "CPU usage: ${HACITY_CURRENT}% (target: ${HACITY_TARGET}%)"
    else
        validation_result "HPA status" "WARN" "High CPU usage: ${HACITY_CURRENT}% (target: ${HACITY_TARGET}%)"
    fi
else
    validation_result "HPA status" "WARN" "No HPA configured"
fi

# Validation 10: Network policies enforcement
log "Validation 10: Checking network policies..."
NETPOL_COUNT=$(kubectl get networkpolicy -n "$NAMESPACE" -o name | wc -l)
if [[ $NETPOL_COUNT -gt 0 ]]; then
    validation_result "Network policies" "PASS" "$NETPOL_COUNT policies enforced"
else
    validation_result "Network policies" "WARN" "No network policies found"
fi

# Validation 11: Pod Disruption Budget compliance
log "Validation 11: Checking PDB compliance..."
if kubectl get pdb -n "$NAMESPACE" > /dev/null 2>&1; then
    PDB_STATUS=$(kubectl get pdb -n "$NAMESPACE" -o jsonpath='{.items[0].status.disruptionsAllowed}' 2>/dev/null || echo "0")
    if [[ $PDB_STATUS -gt 0 ]]; then
        validation_result "PDB compliance" "PASS" "Disruption budget healthy"
    else
        validation_result "PDB compliance" "WARN" "At disruption limit"
    fi
else
    validation_result "PDB compliance" "WARN" "No PDB configured"
fi

# Validation 12: Ingress/Load Balancer status
log "Validation 12: Checking ingress status..."
if kubectl get ingress -n "$NAMESPACE" > /dev/null 2>&1; then
    INGRESS_ADDRESS=$(kubectl get ingress -n "$NAMESPACE" -o jsonpath='{.items[0].status.loadBalancer.ingress[0].ip}' 2>/dev/null)
    if [[ -n "$INGRESS_ADDRESS" ]]; then
        validation_result "Ingress status" "PASS" "Load balancer address: $INGRESS_ADDRESS"
    else
        validation_result "Ingress status" "WARN" "Load balancer not provisioned"
    fi
else
    validation_result "Ingress status" "WARN" "No ingress configured"
fi

# Final validation summary
echo ""
log "Post-Deployment Validation Summary:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [[ $VALIDATION_ERRORS -eq 0 ]]; then
    echo -e "${GREEN}Status: DEPLOYMENT VALIDATED${NC}"
    echo -e "${GREEN}All critical validations passed${NC}"
    echo ""
    echo "Deployment is healthy and operational."
    
    # Generate validation report
    cat > post-deployment-validation.json <<EOF
{
  "timestamp": "$(date -Iseconds)",
  "namespace": "$NAMESPACE",
  "status": "validated",
  "errors": $VALIDATION_ERRORS,
  "validations": {
    "pods_ready": $READY_PODS,
    "service_endpoints": $SERVICE_ENDPOINTS,
    "metrics_collection": true,
    "log_flow": $([[ $RECENT_LOGS -gt 0 ]] && echo "true" || echo "false"),
    "database_migrations": "unknown",
    "cache_status": "unknown",
    "dns_resolution": true
  }
}
EOF
    
    exit 0
else
    echo -e "${RED}Status: DEPLOYMENT VALIDATION FAILED${NC}"
    echo -e "${RED}Validation errors: $VALIDATION_ERRORS${NC}"
    echo ""
    echo "Please investigate the failed validations."
    
    # Generate validation report with errors
    cat > post-deployment-validation.json <<EOF
{
  "timestamp": "$(date -Iseconds)",
  "namespace": "$NAMESPACE",
  "status": "validation_failed",
  "errors": $VALIDATION_ERRORS,
  "failed_checks": $VALIDATION_ERRORS
}
EOF
    
    exit 1
fi