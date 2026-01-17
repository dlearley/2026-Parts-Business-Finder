#!/bin/bash

set -e

DEPLOYMENT=""
REPLICAS=""
NAMESPACE="parts-finder"

usage() {
    cat <<EOF
Usage: $0 --deployment <deployment-name> --replicas <count> [--namespace <namespace>]

Scale a Kubernetes deployment manually.

Options:
    --deployment    Name of the deployment to scale
    --replicas      Target number of replicas
    --namespace     Kubernetes namespace (default: parts-finder)
    -h, --help      Show this help message

Examples:
    $0 --deployment parts-finder-api --replicas 10
    $0 --deployment parts-finder-worker --replicas 5 --namespace parts-finder
EOF
    exit 1
}

while [[ $# -gt 0 ]]; do
    case $1 in
        --deployment)
            DEPLOYMENT="$2"
            shift 2
            ;;
        --replicas)
            REPLICAS="$2"
            shift 2
            ;;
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

if [[ -z "$DEPLOYMENT" ]] || [[ -z "$REPLICAS" ]]; then
    echo "Error: --deployment and --replicas are required"
    usage
fi

if ! [[ "$REPLICAS" =~ ^[0-9]+$ ]]; then
    echo "Error: replicas must be a positive integer"
    exit 1
fi

echo "Scaling deployment $DEPLOYMENT in namespace $NAMESPACE to $REPLICAS replicas..."

CURRENT_REPLICAS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}' 2>/dev/null || echo "0")

if [[ "$CURRENT_REPLICAS" == "0" ]]; then
    echo "Error: Deployment $DEPLOYMENT not found in namespace $NAMESPACE"
    exit 1
fi

echo "Current replicas: $CURRENT_REPLICAS"
echo "Target replicas: $REPLICAS"

kubectl scale deployment "$DEPLOYMENT" -n "$NAMESPACE" --replicas="$REPLICAS"

echo "Waiting for deployment to scale..."
kubectl rollout status deployment "$DEPLOYMENT" -n "$NAMESPACE" --timeout=5m

NEW_REPLICAS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}')
READY_REPLICAS=$(kubectl get deployment "$DEPLOYMENT" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}')

echo "Scaling complete!"
echo "Desired replicas: $NEW_REPLICAS"
echo "Ready replicas: $READY_REPLICAS"
