# Kubernetes Setup Guide for Parts Finder

## Overview

This guide provides instructions for setting up the Kubernetes cluster and deploying the Parts Finder application using the provided manifests.

## Prerequisites

- Kubernetes cluster (Minikube, Kind, EKS, GKE, AKS)
- kubectl configured and working
- Helm installed (optional but recommended for templating)

## Cluster Setup

### Using Minikube

```bash
minikube start --cpus=4 --memory=8192
minikube addons enable ingress
```

### Using Kind

```bash
kind create cluster --name parts-finder
```

### Using EKS

```bash
ekctl create cluster --name parts-finder --region us-west-2 --nodegroup-name workers --node-type t3.medium --nodes 3
```

### Using GKE

```bash
gcloud container clusters create parts-finder --num-nodes=3 --machine-type=e2-medium
```

### Using AKS

```bash
az aks create --resource-group parts-finder --name parts-finder --node-count 3 --node-vm-size Standard_D2_v2
```

## Manifest Structure

The manifests are organized as follows:

- `k8s/`: Base Kubernetes manifests
  - `namespace.yaml`: Namespace and resource quotas
  - `configmap.yaml`: Non-sensitive configuration
  - `secrets.yaml`: Sensitive data (template)
  - `api-deployment.yaml`: API service deployment
  - `worker-deployment.yaml`: Worker service deployment
  - `postgres-statefulset.yaml`: PostgreSQL database
  - `redis-statefulset.yaml`: Redis cache
  - `ingress.yaml`: HTTP routing & TLS
  - `networkpolicy.yaml`: Pod-to-pod security
  - `rbac.yaml`: Role-based access control
  - `pdb.yaml`: Pod disruption budgets
  - `hpa.yaml`: Auto-scaling policies
  - `storage-class.yaml`: Storage provisioning
  - `kustomization.yaml`: Base manifest composition
  - `overlays/`: Environment-specific overlays
    - `dev/`: Development environment
    - `staging/`: Staging environment
    - `production/`: Production environment

## Applying Manifests

### Development Environment

```bash
kubectl apply -k k8s/overlays/dev
```

### Staging Environment

```bash
kubectl apply -k k8s/overlays/staging
```

### Production Environment

```bash
kubectl apply -k k8s/overlays/production
```

## Debugging

### Check Pod Status

```bash
kubectl get pods -n parts-finder
kubectl describe pod -n parts-finder <pod-name>
```

### Check Logs

```bash
kubectl logs -n parts-finder <pod-name>
kubectl logs -f -n parts-finder -l app=parts-finder-api
```

### Check Events

```bash
kubectl get events -n parts-finder
```

### Check Metrics

```bash
kubectl top pods -n parts-finder
kubectl top nodes
```

## Scaling Deployments

### Manual Scaling

```bash
kubectl scale deployment parts-finder-api --replicas=5 -n parts-finder
```

### Auto-scaling

The Horizontal Pod Autoscaler (HPA) is configured to automatically scale the API and worker services based on CPU and memory utilization.

## Updating Images

To update the container images, modify the `image` field in the respective deployment or StatefulSet manifests and apply the changes.

```bash
kubectl set image deployment/parts-finder-api api=parts-finder-api:v2 -n parts-finder
```

## Network Policy Troubleshooting

### Check Network Policies

```bash
kubectl get networkpolicies -n parts-finder
kubectl describe networkpolicy -n parts-finder <policy-name>
```

### Test Pod-to-Pod Communication

```bash
kubectl exec -it -n parts-finder <api-pod> -- sh
# Inside pod: telnet postgres.parts-finder.svc.cluster.local 5432
```

## Ingress Testing

### Get Ingress IP/Hostname

```bash
kubectl get ingress -n parts-finder
```

### Test Ingress Routing

```bash
curl -H "Host: api.parts-finder.com" http://<ingress-ip>/health
```

## Failure Resilience Testing

### Delete a Pod

```bash
kubectl delete pod -n parts-finder <pod-name>
```

### Drain a Node

```bash
kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data
```

### Check Pod Disruption Budgets

```bash
kubectl get pdb -n parts-finder
```

## Troubleshooting Guide

### Common Issues

1. **Pods Not Starting**: Check the logs and events for errors.
2. **Network Policies Blocking Traffic**: Verify the network policies and adjust as needed.
3. **Ingress Not Routing Traffic**: Check the Ingress annotations and TLS configuration.
4. **HPA Not Scaling**: Ensure the metrics server is installed and running.

### Examples

#### Check Logs

```bash
kubectl logs -n parts-finder <pod-name>
```

#### Check Events

```bash
kubectl get events -n parts-finder
```

#### Check Metrics

```bash
kubectl top pods -n parts-finder
```

## Conclusion

This guide provides a comprehensive overview of setting up and managing the Parts Finder application on Kubernetes. For more detailed information, refer to the official Kubernetes documentation.