#!/bin/bash
set -euo pipefail

# Pre-Deployment Validation Script for Parts Finder Platform
# Usage: ./scripts/validate-deployment.sh --image parts-finder-api:v1.2.0 --environment production

# Default parameters
IMAGE=""
ENVIRONMENT="production"
KUBE_CONTEXT=""
NAMESPACE="parts-finder"
REGISTRY=""
SECURITY_SCAN="true"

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
        --image)
            IMAGE="$2"
            shift 2
            ;;
        --environment)
            ENVIRONMENT="$2"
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
        --registry)
            REGISTRY="$2"
            shift 2
            ;;
        --security-scan)
            SECURITY_SCAN="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --image <image>           Docker image to validate (required)"
            echo "  --environment <env>       Environment (staging/production)"
            echo "  --namespace <ns>          Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx>     Kubernetes context"
            echo "  --registry <registry>    Container registry URL"
            echo "  --security-scan <bool>   Enable security scanning (default: true)"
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

log "Starting pre-deployment validation"
log "Image: $IMAGE"
log "Environment: $ENVIRONMENT"
log "Namespace: $NAMESPACE"
log "Security scanning: $SECURITY_SCAN"

# Validation 1: Check if image exists in registry
log "Validation 1: Checking if image exists in registry..."
if docker manifest inspect "$IMAGE" > /dev/null 2>&1; then
    validation_result "Image existence" "PASS" "Image $IMAGE exists in registry"
else
    validation_result "Image existence" "FAIL" "Image $IMAGE not found in registry"
fi

# Validation 2: Check image vulnerabilities (if security scanning enabled)
if [[ "$SECURITY_SCAN" == "true" ]]; then
    log "Validation 2: Checking image vulnerabilities..."
    
    # Try to use Trivy for security scanning (if available)
    if command -v trivy >/dev/null 2>&1; then
        CRITICAL_VULNS=$(trivy image --format json "$IMAGE" | jq '[.Results[]?.Vulnerabilities[]? | select(.Severity == "CRITICAL")] | length' 2>/dev/null || echo "0")
        HIGH_VULNS=$(trivy image --format json "$IMAGE" | jq '[.Results[]?.Vulnerabilities[]? | select(.Severity == "HIGH")] | length' 2>/dev/null || echo "0")
        
        if [[ $CRITICAL_VULNS -eq 0 ]] && [[ $HIGH_VULNS -lt 5 ]]; then
            validation_result "Security scan" "PASS" "No critical vulnerabilities found"
        else
            validation_result "Security scan" "FAIL" "Critical: $CRITICAL_VULNS, High: $HIGH_VULNS vulnerabilities found"
        fi
    else
        # Fallback: basic image check
        validation_result "Security scan" "WARN" "Trivy not available, skipping detailed security scan"
    fi
fi

# Validation 3: Validate Kubernetes manifests (if dry-run available)
log "Validation 3: Validating Kubernetes manifests..."

# Check if we can perform kubectl dry-run
if kubectl version --client > /dev/null 2>&1; then
    # Check if main deployment manifest exists
    if [[ -f "k8s/rolling-deployment-config.yaml" ]]; then
        if kubectl apply --dry-run=client -f k8s/rolling-deployment-config.yaml -n "$NAMESPACE" > /dev/null 2>&1; then
            validation_result "K8s manifests" "PASS" "Kubernetes manifests are valid"
        else
            validation_result "K8s manifests" "FAIL" "Kubernetes manifests contain errors"
        fi
    else
        validation_result "K8s manifests" "WARN" "No k8s/rolling-deployment-config.yaml found"
    fi
else
    validation_result "K8s manifests" "WARN" "kubectl not available for validation"
fi

# Validation 4: Check resource requests/limits
log "Validation 4: Checking resource requests/limits..."

if [[ -f "k8s/rolling-deployment-config.yaml" ]]; then
    # Check for resource specifications
    if grep -q "resources:" k8s/rolling-deployment-config.yaml; then
        if grep -q "requests:" k8s/rolling-deployment-config.yaml && grep -q "limits:" k8s/rolling-deployment-config.yaml; then
            validation_result "Resource specs" "PASS" "Resource requests and limits defined"
        else
            validation_result "Resource specs" "FAIL" "Resource requests or limits missing"
        fi
    else
        validation_result "Resource specs" "FAIL" "No resource specifications found"
    fi
else
    validation_result "Resource specs" "WARN" "Deployment manifest not found"
fi

# Validation 5: Check database compatibility
log "Validation 5: Checking database compatibility..."

# Check if there are migration files that need to be reviewed
if [[ -d "migrations" ]] || [[ -d "db/migrations" ]]; then
    MIGRATION_COUNT=$(find . -name "*migration*" -o -name "*schema*" | wc -l)
    if [[ $MIGRATION_COUNT -gt 0 ]]; then
        validation_result "Database migrations" "WARN" "$MIGRATION_COUNT migration files found - review for compatibility"
    else
        validation_result "Database migrations" "PASS" "No migration conflicts detected"
    fi
else
    validation_result "Database migrations" "PASS" "No migrations to validate"
fi

# Check for backward compatibility indicators
if grep -r "ADD COLUMN\|ALTER TABLE" . --include="*.sql" --include="*.js" --include="*.py" 2>/dev/null | head -5; then
    validation_result "Schema compatibility" "WARN" "Potential schema changes detected - ensure backward compatibility"
else
    validation_result "Schema compatibility" "PASS" "No breaking schema changes detected"
fi

# Validation 6: Check environment variables
log "Validation 6: Checking environment variables..."

REQUIRED_ENV_VARS=("NODE_ENV" "PORT" "DB_HOST" "DB_USER" "DB_NAME")
MISSING_VARS=()

# Check deployment manifest for required environment variables
for var in "${REQUIRED_ENV_VARS[@]}"; do
    if ! grep -q "name: $var" k8s/rolling-deployment-config.yaml 2>/dev/null; then
        MISSING_VARS+=("$var")
    fi
done

if [[ ${#MISSING_VARS[@]} -eq 0 ]]; then
    validation_result "Environment variables" "PASS" "All required environment variables defined"
else
    validation_result "Environment variables" "FAIL" "Missing variables: ${MISSING_VARS[*]}"
fi

# Validation 7: Check disk space and resources
log "Validation 7: Checking cluster resources..."

if kubectl cluster-info > /dev/null 2>&1; then
    # Check node capacity
    NODE_COUNT=$(kubectl get nodes --no-headers | wc -l)
    AVAILABLE_NODES=$(kubectl get nodes --no-headers -l node-role.kubernetes.io/worker=true | wc -l)
    
    if [[ $AVAILABLE_NODES -ge 2 ]]; then
        validation_result "Cluster capacity" "PASS" "$AVAILABLE_NODES worker nodes available"
    else
        validation_result "Cluster capacity" "WARN" "Only $AVAILABLE_NODES worker nodes available"
    fi
    
    # Check for sufficient resources
    TOTAL_CPU=$(kubectl describe nodes | grep -A5 "Allocated resources" | grep "cpu" | awk '{sum+=$2} END {print sum}' 2>/dev/null || echo "0")
    TOTAL_MEMORY=$(kubectl describe nodes | grep -A5 "Allocated resources" | grep "memory" | awk '{sum+=$2} END {print sum}' 2>/dev/null || echo "0")
    
    if [[ $TOTAL_CPU -gt 2000 ]] && [[ $TOTAL_MEMORY -gt 4 ]]; then
        validation_result "Resource availability" "PASS" "Sufficient cluster resources available"
    else
        validation_result "Resource availability" "WARN" "Limited cluster resources - monitor during deployment"
    fi
else
    validation_result "Cluster resources" "WARN" "Cannot access cluster for resource check"
fi

# Validation 8: Check deployment strategies compatibility
log "Validation 8: Checking deployment strategy compatibility..."

# Check if deployment scripts exist
DEPLOYMENT_SCRIPTS=("deploy-blue-green.sh" "deploy-canary.sh" "rollback.sh")
MISSING_SCRIPTS=()

for script in "${DEPLOYMENT_SCRIPTS[@]}"; do
    if [[ ! -f "scripts/$script" ]]; then
        MISSING_SCRIPTS+=("$script")
    fi
done

if [[ ${#MISSING_SCRIPTS[@]} -eq 0 ]]; then
    validation_result "Deployment scripts" "PASS" "All deployment scripts available"
else
    validation_result "Deployment scripts" "FAIL" "Missing scripts: ${MISSING_SCRIPTS[*]}"
fi

# Validation 9: Check health check endpoints
log "Validation 9: Checking health check configuration..."

if grep -q "readinessProbe" k8s/rolling-deployment-config.yaml && grep -q "livenessProbe" k8s/rolling-deployment-config.yaml; then
    validation_result "Health probes" "PASS" "Readiness and liveness probes configured"
else
    validation_result "Health probes" "FAIL" "Missing readiness or liveness probes"
fi

# Validation 10: Check CI/CD pipeline configuration
log "Validation 10: Checking CI/CD pipeline configuration..."

if [[ -f ".github/workflows/deploy-staging.yml" ]] && [[ -f ".github/workflows/deploy-production.yml" ]]; then
    validation_result "CI/CD pipelines" "PASS" "GitHub Actions workflows configured"
else
    validation_result "CI/CD pipelines" "FAIL" "Missing CI/CD workflow files"
fi

# Validation 11: Check monitoring and alerting
log "Validation 11: Checking monitoring configuration..."

if [[ -f "monitoring/deployment-dashboard.json" ]] || [[ -f "monitoring/deployment-alerts.yaml" ]]; then
    validation_result "Monitoring setup" "PASS" "Monitoring configuration found"
else
    validation_result "Monitoring setup" "WARN" "No monitoring configuration found"
fi

# Validation 12: Check rollback capability
log "Validation 12: Checking rollback capability..."

if [[ -f "scripts/rollback.sh" ]] && [[ -x "scripts/rollback.sh" ]]; then
    validation_result "Rollback capability" "PASS" "Rollback script available and executable"
else
    validation_result "Rollback capability" "FAIL" "Rollback script missing or not executable"
fi

# Final validation summary
echo ""
log "Pre-Deployment Validation Summary:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [[ $VALIDATION_ERRORS -eq 0 ]]; then
    echo -e "${GREEN}Status: PASS${NC} - Ready for deployment"
    echo -e "${GREEN}Validation errors: 0${NC}"
    exit 0
else
    echo -e "${RED}Status: FAIL${NC} - Not ready for deployment"
    echo -e "${RED}Validation errors: $VALIDATION_ERRORS${NC}"
    echo ""
    echo "Please address the failed validations before proceeding with deployment."
    exit 1
fi