#!/bin/bash
echo "Applying Kubernetes manifests to cluster..."
kubectl apply -k k8s/overlays/production

echo "Waiting for deployments to be ready..."
kubectl wait --for=condition=available --timeout=300s deployment/parts-finder-api -n parts-finder
kubectl wait --for=condition=available --timeout=300s deployment/parts-finder-worker -n parts-finder