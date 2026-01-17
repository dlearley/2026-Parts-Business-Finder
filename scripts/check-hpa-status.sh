#!/bin/bash

set -e

NAMESPACE="parts-finder"

usage() {
    cat <<EOF
Usage: $0 [--namespace <namespace>]

Check the status of Horizontal Pod Autoscalers.

Options:
    --namespace     Kubernetes namespace (default: parts-finder)
    -h, --help      Show this help message

EOF
    exit 1
}

while [[ $# -gt 0 ]]; do
    case $1 in
        --namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        -h|--help)
            usage
            ;;
        *)
            echo "Unknown option: $1"
            usage
            ;;
    esac
done

echo "========================================="
echo "HPA Status Report - Namespace: $NAMESPACE"
echo "========================================="
echo ""

HPAS=$(kubectl get hpa -n "$NAMESPACE" -o jsonpath='{.items[*].metadata.name}')

if [[ -z "$HPAS" ]]; then
    echo "No HPAs found in namespace $NAMESPACE"
    exit 0
fi

for HPA in $HPAS; do
    echo "Deployment: $HPA"
    echo "-----------------------------------------"
    
    CURRENT=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.status.currentReplicas}')
    DESIRED=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.status.desiredReplicas}')
    MIN=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.spec.minReplicas}')
    MAX=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.spec.maxReplicas}')
    
    echo "Current replicas: $CURRENT"
    echo "Desired replicas: $DESIRED"
    echo "Min/Max: $MIN/$MAX"
    
    CPU_CURRENT=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.status.currentMetrics[?(@.type=="Resource")].resource.current.averageUtilization}' 2>/dev/null || echo "N/A")
    CPU_TARGET=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.spec.metrics[?(@.type=="Resource")].resource.target.averageUtilization}' 2>/dev/null || echo "N/A")
    
    echo "CPU utilization: ${CPU_CURRENT}% (target: ${CPU_TARGET}%)"
    
    kubectl get hpa "$HPA" -n "$NAMESPACE"
    
    echo ""
    echo "Recent scaling events:"
    kubectl get events -n "$NAMESPACE" --sort-by=.metadata.creationTimestamp \
        | grep -i "$HPA" | grep -i "scale" | tail -n 10 || echo "No recent scaling events"
    
    echo ""
    echo "Target deployment status:"
    TARGET_DEPLOYMENT=$(kubectl get hpa "$HPA" -n "$NAMESPACE" -o jsonpath='{.spec.scaleTargetRef.name}')
    kubectl get deployment "$TARGET_DEPLOYMENT" -n "$NAMESPACE" 2>/dev/null || echo "Deployment not found"
    
    echo ""
    echo "========================================="
    echo ""
done

echo "All HPAs checked."
echo ""
echo "For detailed HPA description, run:"
echo "  kubectl describe hpa <hpa-name> -n $NAMESPACE"
