# Auto-Scaling & Load Balancing Deployment Guide

Complete deployment instructions for Phase 6.5 components.

## Prerequisites

### 1. Metrics Server

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
```

Verify:
```bash
kubectl get deployment metrics-server -n kube-system
kubectl top nodes
```

### 2. Prometheus & Prometheus Adapter

If using kube-prometheus-stack:

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --create-namespace
```

Install Prometheus Adapter for custom metrics:

```bash
helm install prometheus-adapter prometheus-community/prometheus-adapter \
  --namespace monitoring \
  --set prometheus.url=http://prometheus-kube-prometheus-prometheus.monitoring.svc \
  --set prometheus.port=9090
```

Verify custom metrics API:
```bash
kubectl get apiservice v1beta1.custom.metrics.k8s.io
```

### 3. VPA (Optional)

```bash
git clone https://github.com/kubernetes/autoscaler.git
cd autoscaler/vertical-pod-autoscaler
./hack/vpa-up.sh
```

Verify:
```bash
kubectl get crd verticalpodautoscalers.autoscaling.k8s.io
```

### 4. Cert-Manager (for HTTPS)

```bash
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml
```

Create ClusterIssuer:
```bash
cat <<EOF | kubectl apply -f -
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: admin@parts-finder.com
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
    - http01:
        ingress:
          class: nginx
EOF
```

## Deployment Steps

### Step 1: Create Namespace

```bash
kubectl create namespace parts-finder
```

### Step 2: Deploy ServiceMonitors

```bash
kubectl apply -f k8s/servicemonitor-custom-metrics.yaml
```

### Step 3: Deploy Horizontal Pod Autoscalers

Choose environment:

**Development:**
```bash
kubectl apply -f k8s/overlays/dev/hpa-dev.yaml
```

**Staging:**
```bash
kubectl apply -f k8s/overlays/staging/hpa-staging.yaml
```

**Production:**
```bash
kubectl apply -f k8s/overlays/production/hpa-production.yaml
```

Or use baseline:
```bash
kubectl apply -f k8s/hpa-api.yaml
kubectl apply -f k8s/hpa-worker.yaml
```

Verify:
```bash
kubectl get hpa -n parts-finder
kubectl describe hpa parts-finder-api-hpa -n parts-finder
```

### Step 4: Deploy Vertical Pod Autoscalers (Optional)

```bash
kubectl apply -f k8s/vpa-api.yaml
kubectl apply -f k8s/vpa-worker.yaml
```

Verify:
```bash
kubectl get vpa -n parts-finder
kubectl describe vpa parts-finder-api-vpa -n parts-finder
```

### Step 5: Deploy Cluster Autoscaler

**Update node group names** in `k8s/cluster-autoscaler.yaml`:
```yaml
- --nodes=1:20:<your-on-demand-node-group>
- --nodes=0:10:<your-spot-node-group>
```

Deploy:
```bash
kubectl apply -f k8s/cluster-autoscaler-rbac.yaml
kubectl apply -f k8s/cluster-autoscaler.yaml
```

Verify:
```bash
kubectl get deployment cluster-autoscaler -n kube-system
kubectl logs -n kube-system -l app=cluster-autoscaler --tail=50
```

### Step 6: Install NGINX Ingress Controller

```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update

helm install ingress-nginx ingress-nginx/ingress-nginx \
  -f k8s/ingress-nginx-values.yaml \
  --namespace ingress-nginx \
  --create-namespace
```

Verify:
```bash
kubectl get pods -n ingress-nginx
kubectl get svc -n ingress-nginx
```

Get external IP/hostname:
```bash
kubectl get svc ingress-nginx-controller -n ingress-nginx
```

### Step 7: Deploy Ingress Rules

Update domain in `k8s/ingress-routing.yaml` if needed, then:

```bash
kubectl apply -f k8s/ingress-routing.yaml
```

Verify:
```bash
kubectl get ingress -n parts-finder
kubectl describe ingress parts-finder-api -n parts-finder
```

### Step 8: Deploy Prometheus Rules

```bash
kubectl apply -f monitoring/prometheus-rules-scaling.yaml
```

Verify:
```bash
kubectl get prometheusrule -n monitoring
```

### Step 9: Deploy AWS ALB (Terraform)

Update variables in `terraform/modules/load-balancer/variables.tf` or create a `terraform.tfvars`:

```hcl
environment         = "production"
vpc_id              = "vpc-xxxxx"
vpc_cidr_block      = "10.0.0.0/16"
public_subnet_ids   = ["subnet-xxx", "subnet-yyy"]
certificate_arn     = "arn:aws:acm:us-east-1:xxx:certificate/xxx"
access_logs_bucket  = "parts-finder-alb-logs"
```

Deploy:
```bash
cd terraform/modules/load-balancer
terraform init
terraform plan
terraform apply
```

Get ALB DNS:
```bash
terraform output alb_dns_name
```

### Step 10: Configure DNS

Point your domain to the ALB or NGINX LB:

```bash
# For ALB
api.parts-finder.com → <ALB DNS name> (CNAME)

# For NGINX Ingress
api.parts-finder.com → <NGINX LB external IP/hostname> (A or CNAME)
```

## Validation

### Run Validation Script

```bash
./scripts/validate-scaling.sh
```

### Check HPA Status

```bash
./scripts/check-hpa-status.sh
```

### Test Scaling

Generate load:
```bash
./scripts/load-test-scaling.sh --url https://api.parts-finder.com
```

Monitor in another terminal:
```bash
watch -n 1 kubectl get hpa -n parts-finder
```

### Verify Metrics

```bash
# Resource metrics
kubectl top pods -n parts-finder
kubectl top nodes

# Custom metrics (if configured)
kubectl get --raw "/apis/custom.metrics.k8s.io/v1beta1/namespaces/parts-finder/pods/*/http_requests_per_second" | jq
```

## Post-Deployment

### Monitor Dashboards

1. Import `monitoring/scaling-dashboard.json` to CloudWatch
2. Configure Grafana dashboards for Prometheus metrics

### Set Up Alerts

The Prometheus rules in `monitoring/prometheus-rules-scaling.yaml` include alerts for:
- HPA maxed out
- HPA flapping
- Cluster Autoscaler failures
- Unschedulable pods

Configure AlertManager to send notifications.

### Review Costs

After 7 days, review:
- Average pod count vs max
- Node utilization
- Spot vs on-demand usage
- VPA recommendations

Adjust min/max replicas and node group sizes accordingly.

## Rollback

### Remove HPA

```bash
kubectl delete hpa parts-finder-api-hpa -n parts-finder
kubectl delete hpa parts-finder-worker-hpa -n parts-finder
```

### Remove VPA

```bash
kubectl delete vpa parts-finder-api-vpa -n parts-finder
kubectl delete vpa parts-finder-worker-vpa -n parts-finder
```

### Remove Cluster Autoscaler

```bash
kubectl delete deployment cluster-autoscaler -n kube-system
kubectl delete clusterrolebinding cluster-autoscaler
kubectl delete clusterrole cluster-autoscaler
kubectl delete serviceaccount cluster-autoscaler -n kube-system
```

### Remove Ingress

```bash
kubectl delete ingress parts-finder-api -n parts-finder
helm uninstall ingress-nginx -n ingress-nginx
```

### Destroy ALB

```bash
cd terraform/modules/load-balancer
terraform destroy
```

## Troubleshooting

See [scaling-troubleshooting.md](scaling-troubleshooting.md) for detailed troubleshooting.

Quick checks:

```bash
# HPA not working
kubectl get apiservice v1beta1.metrics.k8s.io
kubectl describe hpa -n parts-finder

# Pods pending
kubectl get events -n parts-finder | grep -i pending
kubectl describe pod <pending-pod> -n parts-finder

# Cluster Autoscaler
kubectl logs -n kube-system -l app=cluster-autoscaler --tail=100

# Ingress not reachable
kubectl get svc -n ingress-nginx
kubectl logs -n ingress-nginx -l app.kubernetes.io/name=ingress-nginx
```
