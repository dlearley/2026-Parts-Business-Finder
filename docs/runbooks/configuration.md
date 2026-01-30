# Configuration Management Runbook

## Overview

This document describes configuration management for the Parts Business Finder platform, including environment-specific settings and secrets management.

## Configuration Hierarchy

```
┌─────────────────────────────────────────┐
│          Environment Variables          │  (Highest priority)
├─────────────────────────────────────────┤
│          Kubernetes Secrets             │
├─────────────────────────────────────────┤
│          Kubernetes ConfigMaps          │
├─────────────────────────────────────────┤
│          Application Defaults           │  (Lowest priority)
└─────────────────────────────────────────┘
```

## Environment Configuration

### Staging Environment

```yaml
# infrastructure/kubernetes/configmaps/staging.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: parts-api-config
  namespace: staging
data:
  NODE_ENV: "staging"
  LOG_LEVEL: "debug"
  ENABLE_METRICS: "true"
  CACHE_TTL: "300"
  RATE_LIMIT_REQUESTS: "100"
  RATE_LIMIT_WINDOW: "60"
  FEATURE_NEW_SEARCH: "true"
  FEATURE_ENHANCED_FILTERS: "true"
```

### Production Environment

```yaml
# infrastructure/kubernetes/configmaps/production.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: parts-api-config
  namespace: production
data:
  NODE_ENV: "production"
  LOG_LEVEL: "info"
  ENABLE_METRICS: "true"
  CACHE_TTL: "3600"
  RATE_LIMIT_REQUESTS: "1000"
  RATE_LIMIT_WINDOW: "60"
  FEATURE_NEW_SEARCH: "true"
  FEATURE_ENHANCED_FILTERS: "true"
```

## Secrets Management

### Storage

Secrets are stored in:
1. **AWS Secrets Manager**: Database credentials, API keys
2. **Kubernetes Secrets**: Runtime secrets injected into pods
3. **HashiCorp Vault**: Long-term secret storage (optional)

### Secret Types

| Secret | Storage | Rotation | Access |
|--------|---------|----------|--------|
| Database password | Secrets Manager | 90 days | Service account |
| API keys (external) | Secrets Manager | On demand | Service account |
| JWT signing key | Secrets Manager | 365 days | Service account |
| TLS certificates | ACM | Auto-renew | Load balancer |

### Retrieving Secrets

```bash
# AWS Secrets Manager
aws secretsmanager get-secret-value \
    --secret-id parts-finder/production/database \
    --query SecretString --output text

# Kubernetes Secret
kubectl get secret database-credentials -n production -o jsonpath='{.data.password}' | base64 -d
```

### Updating Secrets

```bash
# Update in Secrets Manager
aws secretsmanager put-secret-value \
    --secret-id parts-finder/production/database \
    --secret-string '{"username":"admin","password":"new-password"}'

# Sync to Kubernetes (if using External Secrets Operator)
kubectl annotate externalsecret database-credentials \
    -n production \
    force-sync=$(date +%s)

# Or manually update Kubernetes secret
kubectl create secret generic database-credentials \
    -n production \
    --from-literal=username=admin \
    --from-literal=password=new-password \
    --dry-run=client -o yaml | kubectl apply -f -

# Restart pods to pick up new secret
kubectl rollout restart deployment/parts-api -n production
```

## Configuration Updates

### Update ConfigMap

```bash
# Edit ConfigMap
kubectl edit configmap parts-api-config -n production

# Or apply from file
kubectl apply -f infrastructure/kubernetes/configmaps/production.yaml

# Restart pods to pick up changes
kubectl rollout restart deployment/parts-api -n production
```

### Update Environment Variable

```bash
# Single variable
kubectl set env deployment/parts-api -n production LOG_LEVEL=debug

# Multiple variables
kubectl set env deployment/parts-api -n production \
    LOG_LEVEL=debug \
    CACHE_TTL=600
```

### Feature Flag Update

```bash
# Enable feature
kubectl set env deployment/parts-api -n production FEATURE_NEW_CHECKOUT=true

# Disable feature
kubectl set env deployment/parts-api -n production FEATURE_NEW_CHECKOUT=false

# Gradual rollout via feature flag service (if applicable)
./scripts/features/set-rollout.sh new_checkout 25
```

## Configuration Validation

### Pre-Deployment Check

```bash
# Validate ConfigMap
kubectl apply --dry-run=client -f infrastructure/kubernetes/configmaps/production.yaml

# Verify configuration is applied
kubectl describe deployment parts-api -n production | grep -A 20 "Environment:"
```

### Runtime Verification

```bash
# Check application config endpoint (if available)
curl https://api.parts-finder.com/internal/config | jq .

# Check environment variables in pod
kubectl exec -it deployment/parts-api -n production -- env | sort
```

## Configuration Documentation

### Required Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| NODE_ENV | Yes | - | Environment name |
| DATABASE_HOST | Yes | - | Database hostname |
| DATABASE_PORT | Yes | 5432 | Database port |
| DATABASE_NAME | Yes | - | Database name |
| REDIS_URL | Yes | - | Redis connection URL |
| LOG_LEVEL | No | info | Logging level |
| CACHE_TTL | No | 3600 | Cache TTL in seconds |

### Feature Flags

| Flag | Default | Description |
|------|---------|-------------|
| FEATURE_NEW_SEARCH | false | Enable new search algorithm |
| FEATURE_ENHANCED_FILTERS | false | Enable enhanced filter UI |
| FEATURE_NEW_CHECKOUT | false | Enable new checkout flow |

## Troubleshooting

### Configuration Not Applied

```bash
# Check if ConfigMap exists
kubectl get configmap parts-api-config -n production

# Check if pods are using correct ConfigMap
kubectl describe pod -l app=parts-api -n production | grep -A 10 "Environment From"

# Check for typos in variable names
kubectl exec -it deployment/parts-api -n production -- env | grep -i <variable>
```

### Secret Not Found

```bash
# Check secret exists
kubectl get secret database-credentials -n production

# Check secret is mounted correctly
kubectl describe pod -l app=parts-api -n production | grep -A 10 "Mounts:"

# Check External Secrets sync status (if using)
kubectl get externalsecret database-credentials -n production
```

## Security Considerations

1. **Never commit secrets** to version control
2. **Use separate secrets** per environment
3. **Rotate secrets** regularly
4. **Audit access** to secrets
5. **Use service accounts** with minimal permissions

## Related Documents

- [Deployment Procedures](deployment-standard.md)
- [Security Incident](security-incident.md)
