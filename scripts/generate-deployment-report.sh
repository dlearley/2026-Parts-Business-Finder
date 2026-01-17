#!/bin/bash
set -euo pipefail

# Generate Deployment Report Script
# Usage: ./scripts/generate-deployment-report.sh --deployment parts-finder-api --namespace parts-finder --version v1.2.0 --strategy blue-green --duration 300

# Default parameters
DEPLOYMENT=""
NAMESPACE="parts-finder"
VERSION=""
STRATEGY=""
ENVIRONMENT="production"
DURATION=""
STATUS="success"
OUTPUT_FILE=""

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
        --deployment)
            DEPLOYMENT="$2"
            shift 2
            ;;
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        --version)
            VERSION="$2"
            shift 2
            ;;
        --strategy)
            STRATEGY="$2"
            shift 2
            ;;
        --environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --duration)
            DURATION="$2"
            shift 2
            ;;
        --status)
            STATUS="$2"
            shift 2
            ;;
        --output-file)
            OUTPUT_FILE="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --deployment <name>     Deployment name (required)"
            echo "  --namespace <ns>       Kubernetes namespace (default: parts-finder)"
            echo "  --version <version>    Version deployed"
            echo "  --strategy <strategy>  Deployment strategy used"
            echo "  --environment <env>    Environment (staging/production)"
            echo "  --duration <seconds>  Deployment duration in seconds"
            echo "  --status <status>     Deployment status"
            echo "  --output-file <file>  Output file path"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Set default output file if not provided
if [[ -z "$OUTPUT_FILE" ]]; then
    OUTPUT_FILE="deployment-report-$(date +%Y%m%d-%H%M%S).json"
fi

# Validate required parameters
if [[ -z "$DEPLOYMENT" ]]; then
    error "Deployment name is required"
    exit 1
fi

log "Generating deployment report"
log "Deployment: $DEPLOYMENT"
log "Namespace: $NAMESPACE"
log "Version: ${VERSION:-N/A}"
log "Strategy: ${STRATEGY:-N/A}"
log "Environment: $ENVIRONMENT"
log "Duration: ${DURATION:-N/A}s"
log "Status: $STATUS"
log "Output file: $OUTPUT_FILE"

# Step 1: Gather deployment information
log "Gathering deployment information..."

# Get deployment status
DEPLOYMENT_INFO=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o json 2>/dev/null || echo '{}')
DESIRED_REPLICAS=$(echo "$DEPLOYMENT_INFO" | jq -r '.spec.replicas // 0')
READY_REPLICAS=$(echo "$DEPLOYMENT_INFO" | jq -r '.status.readyReplicas // 0')
AVAILABLE_REPLICAS=$(echo "$DEPLOYMENT_INFO" | jq -r '.status.availableReplicas // 0')
UPDATED_REPLICAS=$(echo "$DEPLOYMENT_INFO" | jq -r '.status.updatedReplicas // 0')

# Get pod information
POD_INFO=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o json 2>/dev/null || echo '{"items":[]}')
POD_COUNT=$(echo "$POD_INFO" | jq '.items | length')
RUNNING_PODS=$(echo "$POD_INFO" | jq '[.items[] | select(.status.phase == "Running")] | length')
FAILED_PODS=$(echo "$POD_INFO" | jq '[.items[] | select(.status.phase == "Failed")] | length')

# Get service information
SERVICE_INFO=$(kubectl get service parts-finder-api-service -n "$NAMESPACE" -o json 2>/dev/null || echo '{}')
ENDPOINTS_COUNT=$(echo "$SERVICE_INFO" | jq '[.subsets[]?.addresses[]?] | length')

# Get image information
IMAGE=$(echo "$DEPLOYMENT_INFO" | jq -r '.spec.template.spec.containers[0].image // "unknown"')

# Get health check status
HEALTH_CHECK_PASSED="unknown"
if kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].status.conditions[?(@.type=="Ready")].status}' 2>/dev/null | grep -q "True"; then
    HEALTH_CHECK_PASSED="true"
else
    HEALTH_CHECK_PASSED="false"
fi

# Get recent events
EVENTS=$(kubectl get events -n "$NAMESPACE" --sort-by='.lastTimestamp' --field-selector involvedObject.name="$DEPLOYMENT" -o json 2>/dev/null || echo '{"items":[]}')
RECENT_EVENTS_COUNT=$(echo "$EVENTS" | jq '.items | length')

# Step 2: Calculate deployment metrics
log "Calculating deployment metrics..."

# Calculate success rate
if [[ $DESIRED_REPLICAS -gt 0 ]]; then
    SUCCESS_RATE=$(echo "scale=2; $READY_REPLICAS * 100 / $DESIRED_REPLICAS" | bc -l)
else
    SUCCESS_RATE="0"
fi

# Determine performance rating
PERFORMANCE_RATING="unknown"
if [[ -n "$DURATION" ]]; then
    if [[ $DURATION -lt 300 ]]; then  # < 5 minutes
        PERFORMANCE_RATING="excellent"
    elif [[ $DURATION -lt 600 ]]; then  # < 10 minutes
        PERFORMANCE_RATING="good"
    elif [[ $DURATION -lt 900 ]]; then  # < 15 minutes
        PERFORMANCE_RATING="fair"
    else
        PERFORMANCE_RATING="poor"
    fi
fi

# Step 3: Generate comprehensive report
log "Generating comprehensive report..."

# Create deployment report
cat > "$OUTPUT_FILE" <<EOF
{
  "report_metadata": {
    "generated_at": "$(date -Iseconds)",
    "report_version": "1.0",
    "generator": "generate-deployment-report.sh"
  },
  "deployment_info": {
    "deployment_name": "$DEPLOYMENT",
    "namespace": "$NAMESPACE",
    "version": "$VERSION",
    "image": "$IMAGE",
    "strategy": "$STRATEGY",
    "environment": "$ENVIRONMENT",
    "status": "$STATUS",
    "timestamp": "$(date -Iseconds)"
  },
  "deployment_metrics": {
    "duration_seconds": $DURATION,
    "performance_rating": "$PERFORMANCE_RATING",
    "success_rate_percent": $SUCCESS_RATE
  },
  "replica_status": {
    "desired_replicas": $DESIRED_REPLICAS,
    "ready_replicas": $READY_REPLICAS,
    "available_replicas": $AVAILABLE_REPLICAS,
    "updated_replicas": $UPDATED_REPLICAS
  },
  "pod_status": {
    "total_pods": $POD_COUNT,
    "running_pods": $RUNNING_PODS,
    "failed_pods": $FAILED_PODS,
    "health_check_passed": $HEALTH_CHECK_PASSED
  },
  "service_status": {
    "service_name": "parts-finder-api-service",
    "endpoints_available": $ENDPOINTS_COUNT
  },
  "events": {
    "recent_events_count": $RECENT_EVENTS_COUNT
  },
  "deployment_checks": {
    "all_replicas_ready": $([ "$READY_REPLICAS" = "$DESIRED_REPLICAS" ] && echo "true" || echo "false"),
    "service_endpoints_healthy": $([ "$ENDPOINTS_COUNT" -gt 0 ] && echo "true" || echo "false"),
    "no_failed_pods": $([ "$FAILED_PODS" = "0" ] && echo "true" || echo "false"),
    "health_checks_passed": $([ "$HEALTH_CHECK_PASSED" = "true" ] && echo "true" || echo "false")
  },
  "deployment_summary": {
    "overall_status": "$STATUS",
    "deployment_successful": $([ "$STATUS" = "success" ] && echo "true" || echo "false"),
    "all_systems_operational": $([ "$READY_REPLICAS" = "$DESIRED_REPLICAS" ] && [ "$ENDPOINTS_COUNT" -gt 0 ] && [ "$FAILED_PODS" = "0" ] && echo "true" || echo "false"),
    "ready_for_traffic": $([ "$READY_REPLICAS" = "$DESIRED_REPLICAS" ] && [ "$ENDPOINTS_COUNT" -gt 0 ] && echo "true" || echo "false")
  },
  "recommendations": [
EOF

# Add recommendations based on status
if [[ "$STATUS" = "success" ]]; then
    cat >> "$OUTPUT_FILE" <<EOF
    "✅ Deployment completed successfully",
    "✅ Monitor for 30 minutes to ensure stability",
    "✅ Verify all smoke tests pass",
    "✅ Update team on successful deployment"
EOF
elif [[ "$STATUS" = "failure" ]]; then
    cat >> "$OUTPUT_FILE" <<EOF
    "❌ Deployment failed - investigate logs and metrics",
    "❌ Check for resource constraints or configuration issues",
    "❌ Consider rolling back to previous stable version",
    "❌ Review deployment procedure for potential improvements"
EOF
elif [[ "$STATUS" = "rollback" ]]; then
    cat >> "$OUTPUT_FILE" <<EOF
    "🔄 Automatic rollback was triggered",
    "🔄 Verify rollback completed successfully",
    "🔄 Investigate the root cause of the original deployment failure",
    "🔄 Plan next deployment attempt after resolving issues"
EOF
else
    cat >> "$OUTPUT_FILE" <<EOF
    "📋 Review deployment status and take appropriate action",
    "📋 Monitor deployment progress closely"
EOF
fi

cat >> "$OUTPUT_FILE" <<EOF
  ],
  "technical_details": {
    "kubectl_version": "$(kubectl version --client --short 2>/dev/null || echo 'unknown')",
    "kubernetes_cluster": "$(kubectl cluster-info --output=go-template --template='{{.server}}' 2>/dev/null || echo 'unknown')",
    "node_count": $(kubectl get nodes --no-headers | wc -l),
    "namespace_exists": $(kubectl get namespace "$NAMESPACE" > /dev/null 2>&1 && echo "true" || echo "false")
  },
  "rollback_information": {
    "rollback_available": true,
    "rollback_script": "./scripts/rollback.sh",
    "previous_version": "$(kubectl rollout history deployment/"$DEPLOYMENT" -n "$NAMESPACE" -o json 2>/dev/null | jq -r '.items[1].metadata.name // "unknown"' || echo "unknown")",
    "rollback_time_estimate_seconds": 300
  }
}
EOF

success "Deployment report generated: $OUTPUT_FILE"

# Step 4: Create human-readable summary
log "Creating human-readable summary..."

SUMMARY_FILE="${OUTPUT_FILE%.json}-summary.md"

cat > "$SUMMARY_FILE" <<EOF
# Deployment Report Summary

**Generated:** $(date)  
**Report File:** $OUTPUT_FILE

## Deployment Details

- **Deployment:** $DEPLOYMENT
- **Namespace:** $NAMESPACE
- **Version:** ${VERSION:-N/A}
- **Image:** $IMAGE
- **Strategy:** ${STRATEGY:-N/A}
- **Environment:** $ENVIRONMENT
- **Status:** $STATUS

## Performance Metrics

- **Duration:** ${DURATION:-N/A} seconds
- **Performance Rating:** ${PERFORMANCE_RATING:-N/A}
- **Success Rate:** ${SUCCESS_RATE:-N/A}%

## Current Status

- **Desired Replicas:** $DESIRED_REPLICAS
- **Ready Replicas:** $READY_REPLICAS
- **Available Replicas:** $AVAILABLE_REPLICAS
- **Updated Replicas:** $UPDATED_REPLICAS

## Pod Status

- **Total Pods:** $POD_COUNT
- **Running Pods:** $RUNNING_PODS
- **Failed Pods:** $FAILED_PODS
- **Health Checks:** $([ "$HEALTH_CHECK_PASSED" = "true" ] && echo "✅ Passed" || echo "❌ Failed")

## Service Status

- **Service:** parts-finder-api-service
- **Endpoints:** $ENDPOINTS_COUNT

## Overall Assessment

EOF

if [[ "$STATUS" = "success" ]] && [[ "$READY_REPLICAS" = "$DESIRED_REPLICAS" ]] && [[ "$ENDPOINTS_COUNT" -gt 0 ]] && [[ "$FAILED_PODS" = "0" ]]; then
    cat >> "$SUMMARY_FILE" <<EOF
✅ **Deployment Successful** - All systems operational

- All replicas are ready
- Service endpoints are healthy
- No failed pods detected
- Health checks passing

**Next Steps:**
- Monitor deployment for 30 minutes
- Verify smoke tests complete successfully
- Update team on successful deployment
EOF
elif [[ "$STATUS" = "failure" ]]; then
    cat >> "$SUMMARY_FILE" <<EOF
❌ **Deployment Failed**

- Deployment did not complete successfully
- Investigate logs and metrics for root cause
- Check resource constraints and configuration

**Next Steps:**
- Review deployment logs
- Check cluster resources
- Consider rollback to previous version
EOF
else
    cat >> "$SUMMARY_FILE" <<EOF
⚠️ **Deployment Needs Attention**

- Some issues detected during deployment
- Manual intervention may be required

**Next Steps:**
- Review deployment status in detail
- Check individual pod logs
- Monitor deployment progress
EOF
fi

cat >> "$SUMMARY_FILE" <<EOF

## Rollback Information

- **Rollback Script:** \`./scripts/rollback.sh\`
- **Previous Version:** $(kubectl rollout history deployment/"$DEPLOYMENT" -n "$NAMESPACE" 2>/dev/null | tail -2 | head -1 || echo "unknown")
- **Rollback Time Estimate:** ~5 minutes

## Monitoring Commands

\`\`\`bash
# Watch deployment status
kubectl rollout status deployment/$DEPLOYMENT -n $NAMESPACE

# Watch pods
watch -n 5 'kubectl get pods -n $NAMESPACE -l app=parts-finder-api'

# Check logs
kubectl logs -f -n $NAMESPACE -l app=parts-finder-api --tail=100

# Run health check
./scripts/health-check.sh --namespace $NAMESPACE
\`\`\`
EOF

success "Human-readable summary created: $SUMMARY_FILE"

# Step 5: Validate report
log "Validating report..."

if [[ -f "$OUTPUT_FILE" ]] && [[ -s "$OUTPUT_FILE" ]]; then
    if jq empty "$OUTPUT_FILE" 2>/dev/null; then
        success "Report validation passed"
    else
        warning "Report validation failed - JSON may be malformed"
    fi
else
    error "Report file is missing or empty"
    exit 1
fi

# Step 6: Output summary
log "Deployment report generated successfully"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "DEPLOYMENT REPORT SUMMARY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Report File: $OUTPUT_FILE"
echo "Summary File: $SUMMARY_FILE"
echo "Status: $STATUS"
echo "Duration: ${DURATION:-N/A}s"
echo "Success Rate: ${SUCCESS_RATE:-N/A}%"
echo "Performance: ${PERFORMANCE_RATING:-N/A}"
echo ""
echo "Overall Status: $([ "$READY_REPLICAS" = "$DESIRED_REPLICAS" ] && [ "$ENDPOINTS_COUNT" -gt 0 ] && [ "$FAILED_PODS" = "0" ] && echo "✅ HEALTHY" || echo "⚠️ NEEDS ATTENTION")"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

success "Report generation completed successfully"