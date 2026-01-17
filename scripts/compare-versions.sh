#!/bin/bash
set -euo pipefail

# Compare Versions Script for Parts Finder Platform
# Usage: ./scripts/compare-versions.sh --current v1.1.0 --candidate v1.2.0

# Default parameters
CURRENT_VERSION=""
CANDIDATE_VERSION=""
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
OUTPUT_FORMAT="table"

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
        --current)
            CURRENT_VERSION="$2"
            shift 2
            ;;
        --candidate)
            CANDIDATE_VERSION="$2"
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
        --output-format)
            OUTPUT_FORMAT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --current <version>      Current version to compare (required)"
            echo "  --candidate <version>    Candidate version to compare (required)"
            echo "  --namespace <ns>       Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx>   Kubernetes context"
            echo "  --output-format <fmt>  Output format (table/json/yaml)"
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Validate required parameters
if [[ -z "$CURRENT_VERSION" ]]; then
    error "Current version is required"
    exit 1
fi

if [[ -z "$CANDIDATE_VERSION" ]]; then
    error "Candidate version is required"
    exit 1
fi

# Set kubectl context if provided
if [[ -n "$KUBE_CONTEXT" ]]; then
    kubectl config use-context "$KUBE_CONTEXT"
fi

log "Comparing versions: $CURRENT_VERSION vs $CANDIDATE_VERSION"

# Function to compare versions
compare_versions() {
    local format="$1"
    
    case "$format" in
        "json")
            compare_versions_json
            ;;
        "yaml")
            compare_versions_yaml
            ;;
        "table"|*)
            compare_versions_table
            ;;
    esac
}

# Get version information
get_version_info() {
    local version="$1"
    local deployment_type="$2"
    
    # For blue-green deployments
    if [[ "$deployment_type" == "blue-green" ]]; then
        local environment=$([ "$version" == "$CURRENT_VERSION" ] && echo "blue" || echo "green")
        local deployment_name="parts-finder-api-$environment"
        
        # Check if deployment exists
        if kubectl get deployment "$deployment_name" -n "$NAMESPACE" &>/dev/null; then
            local image=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}')
            local ready_replicas=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
            local available_replicas=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.status.availableReplicas}' 2>/dev/null || echo "0")
            local age=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.metadata.creationTimestamp}')
            
            echo "$environment|$image|$ready_replicas|$available_replicas|$age|deployment"
        fi
    fi
    
    # For standard deployments
    local deployment_name="parts-finder-api"
    if kubectl get deployment "$deployment_name" -n "$NAMESPACE" &>/dev/null; then
        local image=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}')
        local ready_replicas=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        local available_replicas=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.status.availableReplicas}' 2>/dev/null || echo "0")
        local age=$(kubectl get deployment "$deployment_name" -n "$NAMESPACE" -o jsonpath='{.metadata.creationTimestamp}')
        
        echo "production|$image|$ready_replicas|$available_replicas|$age|deployment"
    fi
    
    # For canary deployments
    local canary_deployment="parts-finder-api-canary"
    if kubectl get deployment "$canary_deployment" -n "$NAMESPACE" &>/dev/null; then
        local canary_image=$(kubectl get deployment "$canary_deployment" -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}')
        if [[ "$canary_image" == *"$CANDIDATE_VERSION"* ]]; then
            local canary_ready=$(kubectl get deployment "$canary_deployment" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
            local canary_age=$(kubectl get deployment "$canary_deployment" -n "$NAMESPACE" -o jsonpath='{.metadata.creationTimestamp}')
            
            echo "canary|$canary_image|$canary_ready|1|$canary_age|deployment"
        fi
    fi
}

# Compare versions in table format
compare_versions_table() {
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "                           VERSION COMPARISON REPORT"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "Current Version: $CURRENT_VERSION"
    echo "Candidate Version: $CANDIDATE_VERSION"
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo ""
    
    # Compare deployment images
    echo "DEPLOYMENT COMPARISON"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    printf "%-15s %-50s %-10s %-15s\n" "VERSION" "IMAGE" "READY" "AVAILABLE"
    printf "%-15s %-50s %-10s %-15s\n" "───────────────" "─────────────────────────────────────────────────" "──────────" "───────────────"
    
    # Get current version info
    local current_info=$(get_version_info "$CURRENT_VERSION" "blue-green")
    if [[ -n "$current_info" ]]; then
        IFS='|' read -r env image ready available age type <<< "$current_info"
        printf "%-15s %-50s %-10s %-15s\n" "$CURRENT_VERSION ($env)" "$image" "$ready" "$available"
    else
        # Check if current version is running in standard deployment
        local current_image=$(kubectl get deployment parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}' 2>/dev/null || echo "Not found")
        local current_ready=$(kubectl get deployment parts-finder-api -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        local current_available=$(kubectl get deployment parts-finder-api -n "$NAMESPACE" -o jsonpath='{.status.availableReplicas}' 2>/dev/null || echo "0")
        printf "%-15s %-50s %-10s %-15s\n" "$CURRENT_VERSION" "$current_image" "$current_ready" "$current_available"
    fi
    
    # Get candidate version info
    local candidate_info=$(get_version_info "$CANDIDATE_VERSION" "blue-green")
    if [[ -n "$candidate_info" ]]; then
        IFS='|' read -r env image ready available age type <<< "$candidate_info"
        printf "%-15s %-50s %-10s %-15s\n" "$CANDIDATE_VERSION ($env)" "$image" "$ready" "$available"
    else
        # Check if candidate version is running in canary
        local canary_info=$(get_version_info "$CANDIDATE_VERSION" "canary")
        if [[ -n "$canary_info" ]]; then
            IFS='|' read -r env image ready available age type <<< "$canary_info"
            printf "%-15s %-50s %-10s %-15s\n" "$CANDIDATE_VERSION (canary)" "$image" "$ready" "$available"
        else
            printf "%-15s %-50s %-10s %-15s\n" "$CANDIDATE_VERSION" "Not deployed" "N/A" "N/A"
        fi
    fi
    
    echo ""
    
    # Compare pod status
    echo "POD STATUS COMPARISON"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Get pods for current version
    echo "Current Version Pods ($CURRENT_VERSION):"
    kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api,version=blue -o wide 2>/dev/null || \
    kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o wide 2>/dev/null | grep "$CURRENT_VERSION" || \
    echo "  No pods found for current version"
    
    echo ""
    echo "Candidate Version Pods ($CANDIDATE_VERSION):"
    kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api,version=green -o wide 2>/dev/null || \
    kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api,version=canary -o wide 2>/dev/null || \
    echo "  No pods found for candidate version"
    
    echo ""
    
    # Compare metrics (if available)
    echo "PERFORMANCE METRICS COMPARISON"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Check if we can get performance metrics
    if kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api &>/dev/null; then
        local pod_name=$(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
        
        if [[ -n "$pod_name" ]]; then
            # Get memory and CPU usage
            local memory_usage=$(kubectl top pod "$pod_name" -n "$NAMESPACE" 2>/dev/null | tail -1 | awk '{print $3}' || echo "N/A")
            local cpu_usage=$(kubectl top pod "$pod_name" -n "$NAMESPACE" 2>/dev/null | tail -1 | awk '{print $2}' || echo "N/A")
            
            printf "%-20s %-15s %-15s\n" "METRIC" "CURRENT" "CANDIDATE"
            printf "%-20s %-15s %-15s\n" "────────────────────" "───────────────" "───────────────"
            printf "%-20s %-15s %-15s\n" "Memory Usage" "$memory_usage" "TBD"
            printf "%-20s %-15s %-15s\n" "CPU Usage" "$cpu_usage" "TBD"
        else
            echo "Unable to get performance metrics"
        fi
    else
        echo "No pods available for metrics comparison"
    fi
    
    echo ""
    
    # Compare features (placeholder)
    echo "FEATURE COMPARISON"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "Feature comparison requires application-specific analysis"
    echo "Review application changelog and release notes for detailed comparison"
    
    echo ""
    
    # Comparison summary
    echo "COMPARISON SUMMARY"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Determine which version is currently active
    local active_version="unknown"
    
    # Check blue-green active environment
    local blue_ready=$(kubectl get deployment parts-finder-api-blue -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
    local green_ready=$(kubectl get deployment parts-finder-api-green -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
    
    if [[ "$blue_ready" != "0" ]] && [[ "$blue_ready" != "null" ]]; then
        active_version="blue"
    elif [[ "$green_ready" != "0" ]] && [[ "$green_ready" != "null" ]]; then
        active_version="green"
    else
        # Check standard deployment
        local standard_ready=$(kubectl get deployment parts-finder-api -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        if [[ "$standard_ready" != "0" ]] && [[ "$standard_ready" != "null" ]]; then
            active_version="standard"
        fi
    fi
    
    echo "Active Environment: $active_version"
    echo ""
    
    if [[ "$active_version" == "blue" ]] || [[ "$active_version" == "green" ]]; then
        echo "Deployment Strategy: Blue-Green"
    elif kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" &>/dev/null; then
        echo "Deployment Strategy: Canary"
        local canary_weight=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[1].weight}' 2>/dev/null || echo "0")
        echo "Canary Traffic: ${canary_weight}%"
    else
        echo "Deployment Strategy: Rolling"
    fi
    
    echo ""
    
    # Provide recommendations
    echo "RECOMMENDATIONS"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    if [[ "$active_version" == "unknown" ]]; then
        echo "⚠️  Unable to determine active deployment"
        echo "   Recommendation: Check deployment status manually"
    elif [[ "$active_version" == "blue" ]] || [[ "$active_version" == "green" ]]; then
        echo "✅ Blue-Green deployment detected"
        echo "   Current: $CURRENT_VERSION"
        echo "   Target: $CANDIDATE_VERSION"
        echo "   Recommendation: Use blue-green deployment procedure"
    elif [[ "$active_version" == "canary" ]]; then
        echo "✅ Canary deployment detected"
        echo "   Current: $CURRENT_VERSION"
        echo "   Candidate: $CANDIDATE_VERSION"
        echo "   Recommendation: Use canary deployment procedure"
    else
        echo "✅ Rolling deployment detected"
        echo "   Current: $CURRENT_VERSION"
        echo "   Candidate: $CANDIDATE_VERSION"
        echo "   Recommendation: Use rolling deployment procedure"
    fi
    
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

# Compare versions in JSON format
compare_versions_json() {
    local timestamp=$(date -Iseconds)
    
    cat <<EOF
{
  "timestamp": "$timestamp",
  "comparison": {
    "current_version": "$CURRENT_VERSION",
    "candidate_version": "$CANDIDATE_VERSION",
    "namespace": "$NAMESPACE"
  },
  "deployments": {
    "current": $(get_version_info "$CURRENT_VERSION" "blue-green" | jq -R 'split("|") | {environment: .[0], image: .[1], ready_replicas: .[2], available_replicas: .[3], age: .[4], type: .[5]}' 2>/dev/null || echo '{}'),
    "candidate": $(get_version_info "$CANDIDATE_VERSION" "blue-green" | jq -R 'split("|") | {environment: .[0], image: .[1], ready_replicas: .[2], available_replicas: .[3], age: .[4], type: .[5]}' 2>/dev/null || echo '{}')
  }
}
EOF
}

# Compare versions in YAML format
compare_versions_yaml() {
    echo "Version Comparison Report"
    echo "========================"
    echo "Current Version: $CURRENT_VERSION"
    echo "Candidate Version: $CANDIDATE_VERSION"
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo ""
    
    # Get deployment information
    echo "Current Deployment:"
    kubectl get deployment parts-finder-api -n "$NAMESPACE" -o yaml 2>/dev/null || echo "Deployment not found"
    
    echo ""
    echo "Candidate Deployment:"
    kubectl get deployment parts-finder-api-green -n "$NAMESPACE" -o yaml 2>/dev/null || \
    kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" -o yaml 2>/dev/null || \
    echo "Candidate deployment not found"
}

# Execute the function
compare_versions "$OUTPUT_FORMAT"

success "Version comparison completed successfully"