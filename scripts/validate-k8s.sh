#!/bin/bash
echo "Validating Kubernetes manifests..."
kubectl apply -k k8s/overlays/dev --dry-run=client --validate=true

echo "Checking for security issues..."
kubectl auth can-i get pods --as=system:serviceaccount:parts-finder:parts-finder-api

echo "Verifying ingress configuration..."
kubectl apply -f k8s/ingress.yaml --dry-run=client