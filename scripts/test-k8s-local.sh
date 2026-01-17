#!/bin/bash
echo "Testing Kubernetes manifests on local cluster..."

# Apply manifests
kubectl apply -k k8s/overlays/dev

# Wait for pods to be ready
echo "Waiting for pods to be ready..."
kubectl wait --for=condition=Ready pod -l app=parts-finder-api --timeout=300s -n parts-finder
kubectl wait --for=condition=Ready pod -l app=parts-finder-worker --timeout=300s -n parts-finder

# Check pod status
echo "Checking pod status..."
kubectl get pods -n parts-finder
kubectl describe pod -n parts-finder -l app=parts-finder-api

# Check logs
echo "Checking logs..."
kubectl logs -n parts-finder -l app=parts-finder-api
kubectl logs -f -n parts-finder -l app=parts-finder-api &

# Port-forward to test API locally
echo "Port-forwarding to test API locally..."
kubectl port-forward -n parts-finder svc/parts-finder-api 3000:3000 &

# Test health endpoint
echo "Testing health endpoint..."
curl http://localhost:3000/health

# Check service discovery
echo "Checking service discovery..."
kubectl run -it --rm debug --image=alpine --restart=Never -- sh -c "ping parts-finder-api.parts-finder.svc.cluster.local"

# Cleanup
kill %1
kill %2