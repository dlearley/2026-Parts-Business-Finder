# Production Deployment

**Platform:** 2026-Parts-Business-Finder  
**Phase:** 14.3.1 - Go-Live Execution  
**Deployment Date:** 2026-01-XX  
**Version:** 2.0.0

---

## Overview

This document provides step-by-step instructions for executing the production deployment during the go-live phase.

---

## Deployment Prerequisites

### Pre-Deployment Checklist

- [ ] Go/No-Go decision: APPROVED
- [ ] All team members in position
- [ ] Rollback plan reviewed
- [ ] Monitoring dashboards open
- [ ] Communication channels active
- [ ] Database backup completed
- [ ] Deployment artifacts verified
- [ ] Feature flags configured

---

## Step 1: Pre-Deployment Checks (T-30 min)

### 1.1 Verify System Health

```bash
#!/bin/bash
# pre-deployment-checks.sh

echo "🔍 Running Pre-Deployment Checks..."
echo "Timestamp: $(date)"
echo ""

# Check current deployment status
echo "Current deployment status:"
kubectl get deployments -n parts-finder

# Check pod status
echo ""
echo "Pod status:"
kubectl get pods -n parts-finder -o wide

# Check service endpoints
echo ""
echo "Service status:"
kubectl get svc -n parts-finder

# Verify no failing pods
FAILED_PODS=$(kubectl get pods -n parts-finder --field-selector=status.phase!=Running --no-headers | wc -l)
if [ "$FAILED_PODS" -gt 0 ]; then
  echo "❌ WARNING: $FAILED_PODS pods not in Running state"
  kubectl get pods -n parts-finder --field-selector=status.phase!=Running
else
  echo "✅ All pods running"
fi

# Check current version
CURRENT_VERSION=$(kubectl get deployment parts-finder-api -n parts-finder -o jsonpath='{.spec.template.spec.containers[0].image}' | cut -d: -f2)
echo ""
echo "Current version: $CURRENT_VERSION"

# Check resource utilization
echo ""
echo "Resource utilization:"
kubectl top nodes
kubectl top pods -n parts-finder

# Verify health endpoint
echo ""
echo "Health check:"
curl -sf https://api.parts-finder.com/health | jq .

echo ""
echo "✅ Pre-deployment checks complete"
```

### 1.2 Check Current Version

```bash
# Get detailed version information
kubectl get deployment parts-finder-api -n parts-finder -o yaml | grep image
kubectl get deployment parts-finder-web -n parts-finder -o yaml | grep image
kubectl get deployment parts-finder-worker -n parts-finder -o yaml | grep image

# Get Git commit info
curl -sf https://api.parts-finder.com/version | jq .
```

### 1.3 Verify Backup Status

```bash
# Verify database backup
aws rds describe-db-snapshots \
  --db-snapshot-identifier "pre-deployment-$(date +%Y%m%d)" \
  --query 'DBSnapshots[0].[DBSnapshotIdentifier,Status,SnapshotCreateTime]'

# Verify application config backup
kubectl get configmap parts-finder-config -n parts-finder -o yaml > /tmp/config-backup-$(date +%Y%m%d).yaml
echo "Config backed up to /tmp/config-backup-$(date +%Y%m%d).yaml"
```

---

## Step 2: Database Migration (T-15 min)

### 2.1 Pre-Migration Check

```bash
# Check current migration status
kubectl exec -n parts-finder deployment/parts-finder-api -- npm run db:migrate:status

# Verify no long-running queries
kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./db').query(\"SELECT pid, now() - query_start AS duration, query FROM pg_stat_activity WHERE state = 'active' AND now() - query_start > interval '5 minutes'\")"
```

### 2.2 Execute Migration

```bash
#!/bin/bash
# execute-migration.sh

echo "🗄️ Executing Database Migration..."
echo "Timestamp: $(date)"
echo ""

# Create migration log
MIGRATION_LOG="/var/log/parts-finder-migrations-$(date +%Y%m%d-%H%M%S).log"

# Run migrations
kubectl exec -n parts-finder deployment/parts-finder-api -- \
  npm run db:migrate:up 2>&1 | tee $MIGRATION_LOG

MIGRATION_STATUS=${PIPESTATUS[0]}

if [ $MIGRATION_STATUS -eq 0 ]; then
  echo ""
  echo "✅ Migration completed successfully"
  
  # Verify migration status
  echo "Verifying migration status..."
  kubectl exec -n parts-finder deployment/parts-finder-api -- npm run db:migrate:status
else
  echo ""
  echo "❌ Migration failed - Check log: $MIGRATION_LOG"
  exit 1
fi
```

### 2.3 Post-Migration Verification

```bash
# Verify database connectivity
kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./db').query('SELECT 1').then(() => console.log('Database OK')).catch((e) => { console.error(e); process.exit(1) })"

# Check migration version
kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./db').query('SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1').then(r => console.log('Latest migration:', r.rows[0].version))"
```

---

## Step 3: Deploy New Version (T-0)

### Option A: Blue-Green Deployment

```bash
#!/bin/bash
# deploy-blue-green.sh

set -e

NEW_IMAGE="parts-finder-api:v2.0.0"
ENVIRONMENT="green"
HEALTH_CHECK_TIMEOUT=300

echo "🚀 Blue-Green Deployment"
echo "New Image: $NEW_IMAGE"
echo "Target Environment: $ENVIRONMENT"
echo "Timestamp: $(date)"
echo ""

# Deploy to green environment
echo "Deploying to $ENVIRONMENT environment..."
kubectl set image deployment/parts-finder-api-$ENVIRONMENT \
  api=$NEW_IMAGE \
  -n parts-finder

# Wait for rollout
echo "Waiting for rollout to complete..."
kubectl rollout status deployment/parts-finder-api-$ENVIRONMENT \
  -n parts-finder \
  --timeout=${HEALTH_CHECK_TIMEOUT}s

# Verify green environment health
echo "Verifying $ENVIRONMENT environment health..."
GREEN_PODS=$(kubectl get pods -n parts-finder \
  -l environment=$ENVIRONMENT \
  --field-selector=status.phase=Running \
  --no-headers | wc -l)

if [ "$GREEN_PODS" -eq 0 ]; then
  echo "❌ No healthy pods in $ENVIRONMENT environment"
  exit 1
fi

echo "✅ $ENVIRONMENT environment has $GREEN_PODS healthy pods"

# Run smoke tests on green
echo "Running smoke tests on $ENVIRONMENT..."
# Temporarily expose green service for testing
kubectl port-forward deployment/parts-finder-api-$ENVIRONMENT 8080:3000 -n parts-finder &
PF_PID=$!
sleep 5

# Run tests
if curl -sf http://localhost:8080/health > /dev/null; then
  echo "✅ Health check passed on $ENVIRONMENT"
else
  echo "❌ Health check failed on $ENVIRONMENT"
  kill $PF_PID 2>/dev/null
  exit 1
fi

kill $PF_PID 2>/dev/null

# Switch traffic
echo "Switching traffic to $ENVIRONMENT..."
kubectl patch svc parts-finder-api -n parts-finder \
  --type merge \
  -p "{\"spec\":{\"selector\":{\"environment\":\"$ENVIRONMENT\"}}}"

# Verify traffic switch
echo "Verifying traffic switch..."
sleep 10
curl -sf https://api.parts-finder.com/version | jq .

echo ""
echo "✅ Blue-green deployment complete"
echo "Traffic now routing to $ENVIRONMENT environment"
```

### Option B: Canary Deployment

```bash
#!/bin/bash
# deploy-canary.sh

set -e

NEW_IMAGE="parts-finder-api:v2.0.0"
INITIAL_TRAFFIC=10
AUTO_PROMOTE=true

echo "🚀 Canary Deployment"
echo "New Image: $NEW_IMAGE"
echo "Initial Traffic: $INITIAL_TRAFFIC%"
echo "Timestamp: $(date)"
echo ""

# Deploy canary version
echo "Deploying canary version..."
cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: parts-finder-api-canary
  namespace: parts-finder
spec:
  replicas: 2
  selector:
    matchLabels:
      app: parts-finder-api
      version: canary
  template:
    metadata:
      labels:
        app: parts-finder-api
        version: canary
    spec:
      containers:
      - name: api
        image: $NEW_IMAGE
        ports:
        - containerPort: 3000
EOF

# Wait for canary pods
kubectl wait --for=condition=ready pod \
  -l version=canary \
  -n parts-finder \
  --timeout=300s

# Configure traffic split
echo "Configuring traffic split: $INITIAL_TRAFFIC% to canary..."
# This would typically be done via Istio/Linkerd or ingress annotations
cat <<EOF | kubectl apply -f -
apiVersion: networking.istio.io/v1beta1
kind: VirtualService
metadata:
  name: parts-finder-api
  namespace: parts-finder
spec:
  hosts:
  - api.parts-finder.com
  http:
  - match:
    - headers:
        canary:
          exact: "true"
    route:
    - destination:
        host: parts-finder-api-canary
      weight: 100
  - route:
    - destination:
        host: parts-finder-api-stable
      weight: $((100 - INITIAL_TRAFFIC))
    - destination:
        host: parts-finder-api-canary
      weight: $INITIAL_TRAFFIC
EOF

# Monitor canary for 10 minutes
echo "Monitoring canary deployment for 10 minutes..."
sleep 600

# Check error rates
ERROR_RATE=$(curl -s "https://monitoring/api/v1/query?query=rate(http_requests_total{status=~'5..'}[5m])" | jq -r '.data.result[0].value[1]')
echo "Current error rate: $ERROR_RATE"

if (( $(echo "$ERROR_RATE < 0.001" | bc -l) )); then
  if [ "$AUTO_PROMOTE" = true ]; then
    echo "Error rate acceptable. Promoting canary to 100%..."
    # Update traffic to 100% canary
    kubectl patch virtualservice parts-finder-api -n parts-finder \
      --type merge \
      -p '{"spec":{"http":[{"route":[{"destination":{"host":"parts-finder-api-canary"},"weight":100}]}]}}'
    
    # Scale down stable
    kubectl scale deployment parts-finder-api-stable --replicas=0 -n parts-finder
    
    echo "✅ Canary promoted to production"
  else
    echo "Canary healthy. Manual promotion required."
  fi
else
  echo "❌ Error rate too high. Rolling back canary..."
  kubectl delete deployment parts-finder-api-canary -n parts-finder
  kubectl delete virtualservice parts-finder-api -n parts-finder
  exit 1
fi
```

### Option C: Rolling Update

```bash
#!/bin/bash
# deploy-rolling.sh

set -e

NEW_IMAGE="parts-finder-api:v2.0.0"
MAX_UNAVAILABLE=1
MAX_SURGE=1

echo "🚀 Rolling Deployment"
echo "New Image: $NEW_IMAGE"
echo "Timestamp: $(date)"
echo ""

# Configure rollout strategy
echo "Configuring rollout strategy..."
kubectl patch deployment parts-finder-api -n parts-finder \
  --type merge \
  -p "{\"spec\":{\"strategy\":{\"type\":\"RollingUpdate\",\"rollingUpdate\":{\"maxUnavailable\":$MAX_UNAVAILABLE,\"maxSurge\":$MAX_SURGE}}}}"

# Update image
echo "Updating image..."
kubectl set image deployment/parts-finder-api \
  api=$NEW_IMAGE \
  -n parts-finder \
  --record

# Monitor rollout
echo "Monitoring rollout..."
kubectl rollout status deployment/parts-finder-api \
  -n parts-finder \
  --timeout=600s

# Verify deployment
kubectl get deployment parts-finder-api -n parts-finder -o wide

echo ""
echo "✅ Rolling deployment complete"
```

---

## Step 4: Post-Deployment Validation (T+5 min)

### 4.1 Run Smoke Tests

```bash
#!/bin/bash
# post-deploy-smoke-tests.sh

echo "🧪 Running Post-Deployment Smoke Tests..."
echo "Timestamp: $(date)"
echo ""

API_URL="https://api.parts-finder.com"
FAILED=0

# Test 1: Health
echo "Test 1: Health Check..."
if curl -sf "${API_URL}/health" | jq -e '.status == "healthy"' > /dev/null; then
  echo "✅ Health check passed"
else
  echo "❌ Health check FAILED"
  ((FAILED++))
fi

# Test 2: Version
echo "Test 2: Version Check..."
VERSION=$(curl -sf "${API_URL}/version" | jq -r '.version')
if [ "$VERSION" = "2.0.0" ]; then
  echo "✅ Version correct: $VERSION"
else
  echo "❌ Version incorrect. Expected 2.0.0, got $VERSION"
  ((FAILED++))
fi

# Test 3: API Endpoints
echo "Test 3: API Endpoints..."
ENDPOINTS=("/api/parts" "/api/orders" "/api/auth/login")
for endpoint in "${ENDPOINTS[@]}"; do
  STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}${endpoint}")
  if [ "$STATUS" = "200" ] || [ "$STATUS" = "401" ]; then
    echo "  ✅ $endpoint: $STATUS"
  else
    echo "  ❌ $endpoint: $STATUS"
    ((FAILED++))
  fi
done

# Test 4: Frontend
echo "Test 4: Frontend Load..."
FRONTEND_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "https://parts-finder.com")
if [ "$FRONTEND_STATUS" = "200" ]; then
  echo "✅ Frontend load passed"
else
  echo "❌ Frontend load FAILED: $FRONTEND_STATUS"
  ((FAILED++))
fi

echo ""
if [ $FAILED -eq 0 ]; then
  echo "✅ All smoke tests passed"
  exit 0
else
  echo "❌ $FAILED test(s) failed"
  exit 1
fi
```

### 4.2 Monitor Error Rates

```bash
#!/bin/bash
# monitor-error-rate.sh

DURATION=${1:-300}  # Default 5 minutes

echo "📊 Monitoring Error Rates for ${DURATION} seconds..."
echo "Timestamp: $(date)"
echo ""

START_TIME=$(date +%s)
END_TIME=$((START_TIME + DURATION))

while [ $(date +%s) -lt $END_TIME ]; do
  # Query Prometheus for error rate
  ERROR_RATE=$(curl -s "https://prometheus/api/v1/query?query=rate(http_requests_total{status=~'5..'}[1m])" | jq -r '.data.result[0].value[1] // 0')
  
  # Format error rate
  ERROR_RATE_PCT=$(echo "$ERROR_RATE * 100" | bc -l)
  
  # Check threshold
  if (( $(echo "$ERROR_RATE > 0.01" | bc -l) )); then
    echo "⚠️  WARNING: Error rate is ${ERROR_RATE_PCT}% (threshold: 1%)"
  else
    echo "✅ Error rate: ${ERROR_RATE_PCT}%"
  fi
  
  sleep 10
done

echo ""
echo "Monitoring complete"
```

### 4.3 Verify All Pods Healthy

```bash
# Check all pods are running
echo "Checking pod status..."
kubectl get pods -n parts-finder

# Check for any restarts
kubectl get pods -n parts-finder -o json | jq '.items[] | select(.status.containerStatuses[0].restartCount > 0) | .metadata.name'

# Check events for any issues
kubectl get events -n parts-finder --sort-by='.lastTimestamp' | tail -20
```

---

## Step 5: Monitor (T+15 min to T+4 hours)

### 5.1 Continuous Monitoring

```bash
#!/bin/bash
# continuous-monitoring.sh

echo "📊 Starting Continuous Monitoring..."
echo "Duration: 4 hours"
echo "Timestamp: $(date)"
echo ""

# Create monitoring log
LOG_FILE="/var/log/parts-finder-launch-$(date +%Y%m%d-%H%M%S).log"

duration=14400  # 4 hours in seconds
interval=60     # Check every minute

for ((i=0; i<duration; i+=interval)); do
  TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
  
  # Check health
  HEALTH_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" https://api.parts-finder.com/health)
  
  # Get error rate
  ERROR_RATE=$(curl -s "https://prometheus/api/v1/query?query=rate(http_requests_total{status=~'5..'}[1m])" | jq -r '.data.result[0].value[1] // 0')
  
  # Get request rate
  REQUEST_RATE=$(curl -s "https://prometheus/api/v1/query?query=rate(http_requests_total[1m])" | jq -r '.data.result[0].value[1] // 0')
  
  # Log status
  echo "$TIMESTAMP | Health: $HEALTH_STATUS | Error Rate: $ERROR_RATE | Requests/sec: $REQUEST_RATE" | tee -a $LOG_FILE
  
  # Alert on issues
  if [ "$HEALTH_STATUS" != "200" ]; then
    echo "⚠️  WARNING: Health check failed at $TIMESTAMP" | tee -a $LOG_FILE
    ./scripts/notify-slack.sh --channel "#launch-monitoring" --message "⚠️ Health check failed"
  fi
  
  if (( $(echo "$ERROR_RATE > 0.01" | bc -l) )); then
    echo "⚠️  WARNING: High error rate at $TIMESTAMP" | tee -a $LOG_FILE
    ./scripts/notify-slack.sh --channel "#launch-monitoring" --message "⚠️ High error rate: ${ERROR_RATE}"
  fi
  
  sleep $interval
done

echo ""
echo "Monitoring complete. Log saved to: $LOG_FILE"
```

### 5.2 Key Metrics to Watch

| Metric | Command | Threshold | Action |
|--------|---------|-----------|--------|
| Error Rate | `rate(http_requests_total{status=~"5.."}[1m])` | > 1% | Alert on-call |
| P95 Latency | `histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))` | > 500ms | Alert on-call |
| Pod Restarts | `rate(kube_pod_container_status_restarts_total[5m])` | > 0 | Investigate |
| CPU Usage | `rate(container_cpu_usage_seconds_total[5m])` | > 80% | Scale if needed |
| Memory Usage | `container_memory_usage_bytes / container_spec_memory_limit_bytes` | > 90% | Alert |
| Database Connections | `postgres_stat_activity_count` | > 80% | Investigate |

---

## Sign-off

| Phase | Owner | Signature | Date |
|-------|-------|-----------|------|
| Pre-Deployment Checks | | | |
| Database Migration | | | |
| Deployment Execution | | | |
| Post-Deployment Validation | | | |
| Launch Complete | | | |

**Deployment Status:** [ ] SUCCESS / [ ] ROLLED BACK

**Notes:**
