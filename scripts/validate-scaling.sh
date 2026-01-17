#!/bin/bash

set -e

NAMESPACE="parts-finder"

usage() {
    cat <<EOF
Usage: $0 [--namespace <namespace>]

Validate scaling components:
  - Metrics Server availability
  - HPA configured and receiving metrics
  - VPA objects present
  - Cluster Autoscaler running
  - Ingress routing configured
  - No scheduling failures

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

echo "Scaling Validation Report"
echo "========================="
echo "Namespace: $NAMESPACE"
echo ""

fail() {
    echo "[FAIL] $1"
    exit 1
}

pass() {
    echo "[PASS] $1"
}

warn() {
    echo "[WARN] $1"
}

# 1. Metrics Server
if kubectl get apiservice v1beta1.metrics.k8s.io >/dev/null 2>&1; then
    pass "Metrics Server APIService found"
else
    fail "Metrics Server APIService not found (v1beta1.metrics.k8s.io)"
fi

if kubectl get pods -n kube-system -l k8s-app=metrics-server >/dev/null 2>&1; then
    pass "Metrics Server pods detected"
else
    warn "Metrics Server pods not found via label k8s-app=metrics-server"
fi

# 2. HPA checks
HPAS=$(kubectl get hpa -n "$NAMESPACE" -o name 2>/dev/null || true)
if [[ -n "$HPAS" ]]; then
    pass "HPA objects exist in namespace $NAMESPACE"
    kubectl get hpa -n "$NAMESPACE"
else
    warn "No HPA objects found in namespace $NAMESPACE"
fi

# HPA metrics availability
if kubectl top pods -n "$NAMESPACE" >/dev/null 2>&1; then
    pass "kubectl top pods works (metrics available)"
else
    warn "kubectl top pods failed - metrics may not be available yet"
fi

# 3. VPA checks
if kubectl get vpa -n "$NAMESPACE" >/dev/null 2>&1; then
    pass "VPA objects exist in namespace $NAMESPACE"
    kubectl get vpa -n "$NAMESPACE"
else
    warn "No VPA objects found in namespace $NAMESPACE (or VPA CRDs not installed)"
fi

# 4. Cluster Autoscaler
if kubectl get deployment cluster-autoscaler -n kube-system >/dev/null 2>&1; then
    pass "Cluster Autoscaler deployment exists"
    kubectl get deployment cluster-autoscaler -n kube-system
else
    warn "Cluster Autoscaler deployment not found"
fi

# 5. Ingress
if kubectl get ingress -n "$NAMESPACE" >/dev/null 2>&1; then
    pass "Ingress objects exist in namespace $NAMESPACE"
    kubectl get ingress -n "$NAMESPACE"
else
    warn "No ingress objects found in namespace $NAMESPACE"
fi

# 6. Scheduling failures
PENDING=$(kubectl get pods -n "$NAMESPACE" --field-selector=status.phase=Pending -o name 2>/dev/null || true)
if [[ -n "$PENDING" ]]; then
    warn "Pending pods detected:"
    echo "$PENDING"
    echo "Describe first pending pod:"
    FIRST=$(echo "$PENDING" | head -n 1 | sed 's|pod/||')
    kubectl describe pod "$FIRST" -n "$NAMESPACE" | sed -n '1,160p'
else
    pass "No pending pods detected"
fi

echo ""
echo "Validation complete."
