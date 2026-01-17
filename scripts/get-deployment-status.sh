#!/bin/bash
set -euo pipefail

# Get Deployment Status Script
# Usage: ./scripts/get-deployment-status.sh --namespace parts-finder

# Default parameters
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
            echo "  --namespace <ns>       Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx> Kubernetes context"
            echo "  --output-format <fmt> Output format (table/json/yaml)"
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

log "Getting deployment status for namespace: $NAMESPACE"

# Function to get deployment status
get_deployment_status() {
    local format="$1"
    
    case "$format" in
        "json")
            get_deployment_status_json
            ;;
        "yaml")
            get_deployment_status_yaml
            ;;
        "table"|*)
            get_deployment_status_table
            ;;
    esac
}

# Get deployment status in table format
get_deployment_status_table() {
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "                        DEPLOYMENT STATUS REPORT"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    
    # Overall cluster status
    echo "CLUSTER OVERVIEW"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "Cluster: $(kubectl cluster-info --output=go-template --template='{{.server}}' 2>/dev/null || echo 'Unknown')"
    echo "Context: $(kubectl config current-context 2>/dev/null || echo 'Unknown')"
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo ""
    
    # Deployment overview
    echo "DEPLOYMENT OVERVIEW"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    local deployments=($(kubectl get deployments -n "$NAMESPACE" -l app=parts-finder-api -o name))
    
    if [[ ${#deployments[@]} -eq 0 ]]; then
        echo "No deployments found with app=parts-finder-api label"
        return
    fi
    
    printf "%-30s %-10s %-10s %-10s %-10s %-15s\n" "DEPLOYMENT" "DESIRED" "READY" "AVAILABLE" "UPDATED" "AGE"
    printf "%-30s %-10s %-10s %-10s %-10s %-15s\n" "────────────────────────────" "────────" "──────" "─────────" "───────" "──────────────"
    
    for deployment in "${deployments[@]}"; do
        local name=$(basename "$deployment")
        local status=$(kubectl get "$deployment" -n "$NAMESPACE" -o jsonpath='{.status}')
        local desired=$(echo "$status" | jq -r '.replicas // 0')
        local ready=$(echo "$status" | jq -r '.readyReplicas // 0')
        local available=$(echo "$status" | jq -r '.availableReplicas // 0')
        local updated=$(echo "$status" | jq -r '.updatedReplicas // 0')
        local age=$(kubectl get "$deployment" -n "$NAMESPACE" -o jsonpath='{.metadata.creationTimestamp}')
        local age_human=$(echo "$age" | xargs -I {} date -d {} +%Y-%m-%d\ %H:%M 2>/dev/null || echo "$age")
        
        # Determine status color
        local status_color=""
        if [[ "$ready" == "$desired" ]] && [[ "$desired" -gt 0 ]]; then
            status_color="$GREEN"
        elif [[ "$ready" -gt 0 ]]; then
            status_color="$YELLOW"
        else
            status_color="$RED"
        fi
        
        printf "$status_color%-30s %-10s %-10s %-10s %-10s %-15s$NC\n" \
            "$name" "$desired" "$ready" "$available" "$updated" "$age_human"
    done
    
    echo ""
    
    # Pod status
    echo "POD STATUS"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    local pods=($(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o name))
    
    if [[ ${#pods[@]} -eq 0 ]]; then
        echo "No pods found with app=parts-finder-api label"
    else
        printf "%-40s %-15s %-20s %-15s\n" "POD" "STATUS" "READY" "RESTARTS"
        printf "%-40s %-15s %-20s %-15s\n" "──────────────────────" "──────" "──────────────" "──────────"
        
        for pod in "${pods[@]}"; do
            local name=$(basename "$pod")
            local pod_status=$(kubectl get "$pod" -n "$NAMESPACE" -o jsonpath='{.status.phase}')
            local ready_status=$(kubectl get "$pod" -n "$NAMESPACE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')
            local restarts=$(kubectl get "$pod" -n "$NAMESPACE" -o jsonpath='{.status.containerStatuses[0].restartCount}')
            
            # Determine pod status color
            local pod_color=""
            case "$pod_status" in
                "Running") pod_color="$GREEN" ;;
                "Pending"|"ContainerCreating") pod_color="$YELLOW" ;;
                "Failed"|"Error"|"CrashLoopBackOff") pod_color="$RED" ;;
                *) pod_color="$NC" ;;
            esac
            
            printf "$pod_color%-40s %-15s %-20s %-15s$NC\n" \
                "$name" "$pod_status" "${ready_status:-False}" "${restarts:-0}"
        done
    fi
    
    echo ""
    
    # Service status
    echo "SERVICE STATUS"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    local services=($(kubectl get services -n "$NAMESPACE" -l app=parts-finder-api -o name))
    
    if [[ ${#services[@]} -eq 0 ]]; then
        echo "No services found with app=parts-finder-api label"
    else
        printf "%-30s %-15s %-15s %-15s\n" "SERVICE" "TYPE" "CLUSTER-IP" "ENDPOINTS"
        printf "%-30s %-15s %-15s %-15s\n" "──────────────────" "────" "──────────" "─────────"
        
        for service in "${services[@]}"; do
            local name=$(basename "$service")
            local svc_type=$(kubectl get "$service" -n "$NAMESPACE" -o jsonpath='{.spec.type}')
            local cluster_ip=$(kubectl get "$service" -n "$NAMESPACE" -o jsonpath='{.spec.clusterIP}')
            local endpoints=$(kubectl get endpoints "$service" -n "$NAMESPACE" -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null | wc -w)
            
            printf "%-30s %-15s %-15s %-15s\n" "$name" "$svc_type" "$cluster_ip" "$endpoints"
        done
    fi
    
    echo ""
    
    # Events summary
    echo "RECENT EVENTS"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    local events=$(kubectl get events -n "$NAMESPACE" -l app=parts-finder-api --sort-by='.lastTimestamp' -o json)
    local event_count=$(echo "$events" | jq '.items | length')
    
    if [[ "$event_count" -gt 0 ]]; then
        printf "%-30s %-15s %-15s\n" "TIME" "TYPE" "REASON"
        printf "%-30s %-15s %-15s\n" "──────────────" "────" "──────"
        
        echo "$events" | jq -r '.items[-10:] | .[] | "\(.lastTimestamp) \(.type) \(.reason)"' | while read -r time type reason; do
            local event_color=""
            case "$type" in
                "Warning") event_color="$RED" ;;
                "Normal") event_color="$GREEN" ;;
                *) event_color="$NC" ;;
            esac
            
            printf "$event_color%-30s %-15s %-15s$NC\n" "$time" "$type" "$reason"
        done
    else
        echo "No recent events found"
    fi
    
    echo ""
    
    # Deployment strategy status
    echo "DEPLOYMENT STRATEGY STATUS"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    # Check for blue-green
    local blue_deployment=$(kubectl get deployment parts-finder-api-blue -n "$NAMESPACE" 2>/dev/null)
    local green_deployment=$(kubectl get deployment parts-finder-api-green -n "$NAMESPACE" 2>/dev/null)
    
    if [[ -n "$blue_deployment" ]] || [[ -n "$green_deployment" ]]; then
        echo "Blue-Green Strategy Detected:"
        [[ -n "$blue_deployment" ]] && echo "  Blue Environment: ✅ Active" || echo "  Blue Environment: ❌ Inactive"
        [[ -n "$green_deployment" ]] && echo "  Green Environment: ✅ Active" || echo "  Green Environment: ❌ Inactive"
        
        # Determine active environment
        local blue_ready=$(kubectl get deployment parts-finder-api-blue -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        local green_ready=$(kubectl get deployment parts-finder-api-green -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
        
        if [[ "$blue_ready" != "0" ]] && [[ "$blue_ready" != "null" ]]; then
            echo "  Active Environment: Blue"
        elif [[ "$green_ready" != "0" ]] && [[ "$green_ready" != "null" ]]; then
            echo "  Active Environment: Green"
        else
            echo "  Active Environment: Unknown"
        fi
        echo ""
    fi
    
    # Check for canary
    local canary_deployment=$(kubectl get deployment parts-finder-api-canary -n "$NAMESPACE" 2>/dev/null)
    local stable_deployment=$(kubectl get deployment parts-finder-api-stable -n "$NAMESPACE" 2>/dev/null)
    
    if [[ -n "$canary_deployment" ]] || [[ -n "$stable_deployment" ]]; then
        echo "Canary Strategy Detected:"
        [[ -n "$stable_deployment" ]] && echo "  Stable Environment: ✅ Active" || echo "  Stable Environment: ❌ Inactive"
        [[ -n "$canary_deployment" ]] && echo "  Canary Environment: ✅ Active" || echo "  Canary Environment: ❌ Inactive"
        
        # Check Istio traffic split
        if kubectl get virtualservice parts-finder-api -n "$NAMESPACE" &>/dev/null; then
            local canary_weight=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[1].weight}' 2>/dev/null || echo "0")
            local stable_weight=$(kubectl get virtualservice parts-finder-api -n "$NAMESPACE" -o jsonpath='{.spec.http[0].route[0].weight}' 2>/dev/null || echo "0")
            echo "  Traffic Split: ${stable_weight}% Stable, ${canary_weight}% Canary"
        fi
        echo ""
    fi
    
    # Health summary
    echo "HEALTH SUMMARY"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    local healthy=true
    
    # Check deployment health
    for deployment in "${deployments[@]}"; do
        local desired=$(kubectl get "$deployment" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}')
        local ready=$(kubectl get "$deployment" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}')
        
        if [[ "$ready" != "$desired" ]]; then
            healthy=false
        fi
    done
    
    # Check service endpoints
    local service_endpoints=$(kubectl get endpoints parts-finder-api-service -n "$NAMESPACE" -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null | wc -w)
    if [[ "$service_endpoints" -eq 0 ]]; then
        healthy=false
    fi
    
    if [[ "$healthy" == "true" ]]; then
        echo -e "Overall Status: ${GREEN}✅ HEALTHY${NC}"
    else
        echo -e "Overall Status: ${RED}❌ UNHEALTHY${NC}"
    fi
    
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
}

# Get deployment status in JSON format
get_deployment_status_json() {
    local timestamp=$(date -Iseconds)
    
    cat <<EOF
{
  "timestamp": "$timestamp",
  "namespace": "$NAMESPACE",
  "context": "$(kubectl config current-context 2>/dev/null || echo 'unknown')",
  "cluster": "$(kubectl cluster-info --output=go-template --template='{{.server}}' 2>/dev/null || echo 'unknown')",
  "deployments": [
EOF

    local first=true
    for deployment in $(kubectl get deployments -n "$NAMESPACE" -l app=parts-finder-api -o name); do
        if [[ "$first" == "false" ]]; then
            echo "," >> /tmp/deployment_status.json
        fi
        first=false
        
        kubectl get "$deployment" -n "$NAMESPACE" -o json | jq '.' >> /tmp/deployment_status.json
    done
    
    cat <<EOF
  ],
  "pods": [
EOF

    local first=true
    for pod in $(kubectl get pods -n "$NAMESPACE" -l app=parts-finder-api -o name); do
        if [[ "$first" == "false" ]]; then
            echo "," >> /tmp/deployment_status.json
        fi
        first=false
        
        kubectl get "$pod" -n "$NAMESPACE" -o json | jq '.' >> /tmp/deployment_status.json
    done
    
    cat <<EOF
  ],
  "services": [
EOF

    local first=true
    for service in $(kubectl get services -n "$NAMESPACE" -l app=parts-finder-api -o name); do
        if [[ "$first" == "false" ]]; then
            echo "," >> /tmp/deployment_status.json
        fi
        first=false
        
        kubectl get "$service" -n "$NAMESPACE" -o json | jq '.' >> /tmp/deployment_status.json
    done
    
    cat <<EOF
  ]
}
EOF
}

# Get deployment status in YAML format
get_deployment_status_yaml() {
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo ""
    
    kubectl get deployments,pods,services,endpoints,events -n "$NAMESPACE" -l app=parts-finder-api -o yaml
}

# Execute the function
get_deployment_status "$OUTPUT_FORMAT"

success "Deployment status retrieved successfully"