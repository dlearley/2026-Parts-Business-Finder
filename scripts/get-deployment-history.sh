#!/bin/bash
set -euo pipefail

# Get Deployment History Script
# Usage: ./scripts/get-deployment-history.sh --namespace parts-finder

# Default parameters
NAMESPACE="parts-finder"
KUBE_CONTEXT=""
OUTPUT_FORMAT="table"
LIMIT=10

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
        --limit)
            LIMIT="$2"
            shift 2
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo "Options:"
            echo "  --namespace <ns>       Kubernetes namespace (default: parts-finder)"
            echo "  --kube-context <ctx> Kubernetes context"
            echo "  --output-format <fmt> Output format (table/json/yaml)"
            echo "  --limit <num>        Number of history entries to show (default: 10)"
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

log "Getting deployment history for namespace: $NAMESPACE"

# Function to get deployment history
get_deployment_history() {
    local format="$1"
    
    case "$format" in
        "json")
            get_deployment_history_json
            ;;
        "yaml")
            get_deployment_history_yaml
            ;;
        "table"|*)
            get_deployment_history_table
            ;;
    esac
}

# Get deployment history in table format
get_deployment_history_table() {
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "                        DEPLOYMENT HISTORY REPORT"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo ""
    
    # Get deployment history
    local deployments=($(kubectl get deployments -n "$NAMESPACE" -l app=parts-finder-api -o name))
    
    if [[ ${#deployments[@]} -eq 0 ]]; then
        echo "No deployments found with app=parts-finder-api label"
        return
    fi
    
    for deployment in "${deployments[@]}"; do
        local name=$(basename "$deployment")
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        echo "Deployment: $name"
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        
        # Get revision history
        local history=$(kubectl rollout history "$deployment" -n "$NAMESPACE" 2>/dev/null || echo "")
        
        if [[ -n "$history" ]]; then
            echo "$history" | head -n +2  # Skip header
            echo ""
            
            # Get detailed history
            kubectl rollout history "$deployment" -n "$NAMESPACE" --revision="$LIMIT" 2>/dev/null | while IFS= read -r line; do
                if [[ "$line" =~ ^REVISION ]]; then
                    continue
                fi
                echo "$line"
            done
            
            echo ""
            
            # Show image for each revision
            echo "REVISION DETAILS:"
            printf "%-12s %-50s %-20s\n" "REVISION" "IMAGE" "AGE"
            printf "%-12s %-50s %-20s\n" "──────────" "─────────────────────────────────────────────────" "──────────────────"
            
            for i in $(seq 1 $LIMIT); do
                local revision_info=$(kubectl rollout history "$deployment" -n "$NAMESPACE" --revision="$i" -o json 2>/dev/null)
                if [[ -n "$revision_info" ]] && [[ "$revision_info" != "null" ]]; then
                    local image=$(echo "$revision_info" | jq -r '.spec.template.spec.containers[0].image // "unknown"')
                    local creation_time=$(echo "$revision_info" | jq -r '.metadata.creationTimestamp')
                    local age=$(echo "$creation_time" | xargs -I {} date -d {} +%Y-%m-%d\ %H:%M 2>/dev/null || echo "$creation_time")
                    
                    printf "%-12s %-50s %-20s\n" "$i" "$image" "$age"
                fi
            done
        else
            echo "No history available"
        fi
        
        echo ""
        echo ""
    done
    
    # Show recent events
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "RECENT DEPLOYMENT EVENTS"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    local events=$(kubectl get events -n "$NAMESPACE" -l app=parts-finder-api --sort-by='.lastTimestamp' -o json)
    local event_count=$(echo "$events" | jq '.items | length')
    
    if [[ "$event_count" -gt 0 ]]; then
        printf "%-20s %-15s %-20s %-15s\n" "TIME" "TYPE" "REASON" "OBJECT"
        printf "%-20s %-15s %-20s %-15s\n" "──────────────────" "──────" "──────" "──────"
        
        echo "$events" | jq -r '.items[-20:] | .[] | "\(.lastTimestamp) \(.type) \(.reason) \(.involvedObject.name)"' | while read -r time type reason object; do
            local event_color=""
            case "$type" in
                "Warning") event_color="$RED" ;;
                "Normal") event_color="$GREEN" ;;
                *) event_color="$NC" ;;
            esac
            
            printf "$event_color%-20s %-15s %-20s %-15s$NC\n" "$time" "$type" "$reason" "$object"
        done
    else
        echo "No recent events found"
    fi
}

# Get deployment history in JSON format
get_deployment_history_json() {
    local timestamp=$(date -Iseconds)
    
    echo "{"
    echo "  \"timestamp\": \"$timestamp\","
    echo "  \"namespace\": \"$NAMESPACE\","
    echo "  \"deployments\": ["
    
    local first_deployment=true
    for deployment in $(kubectl get deployments -n "$NAMESPACE" -l app=parts-finder-api -o name); do
        if [[ "$first_deployment" == "false" ]]; then
            echo ","
        fi
        first_deployment=false
        
        local name=$(basename "$deployment")
        echo "    {"
        echo "      \"name\": \"$name\","
        echo "      \"history\": ["
        
        local first_revision=true
        for i in $(seq 1 $LIMIT); do
            if [[ "$first_revision" == "false" ]]; then
                echo ","
            fi
            first_revision=false
            
            local revision_info=$(kubectl rollout history "$deployment" -n "$NAMESPACE" --revision="$i" -o json 2>/dev/null)
            if [[ -n "$revision_info" ]] && [[ "$revision_info" != "null" ]]; then
                echo "$revision_info" | jq '.' | sed 's/^/        /'
            fi
        done
        
        echo "      ]"
        echo "    }"
    done
    
    echo "  ],"
    echo "  \"events\": "
    
    kubectl get events -n "$NAMESPACE" -l app=parts-finder-api --sort-by='.lastTimestamp' -o json | jq '.' | sed 's/^/  /'
    
    echo "}"
}

# Get deployment history in YAML format
get_deployment_history_yaml() {
    echo "Namespace: $NAMESPACE"
    echo "Timestamp: $(date)"
    echo ""
    
    kubectl get deployments -n "$NAMESPACE" -l app=parts-finder-api -o yaml
    echo "---"
    kubectl get events -n "$NAMESPACE" -l app=parts-finder-api --sort-by='.lastTimestamp' -o yaml
}

# Execute the function
get_deployment_history "$OUTPUT_FORMAT"

success "Deployment history retrieved successfully"