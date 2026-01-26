# Runbook: CRM Integration Failures

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving CRM integration failures at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- CRM API 100% down for 10 minutes
- Critical customer data not syncing to CRM
- All CRM operations failing

**Warning Alerts (P1/P2):**
- CRM API error rate > 25% for 15 minutes
- CRM sync lag > 1 hour
- Partial CRM failures (some operations failing)
- Authentication errors with CRM

### Manual Detection Indicators

- Customer data not appearing in CRM
- Support reports about customer information issues
- CRM sync queue backlog
- Application logs showing CRM errors
- Customer complaints about account issues

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check CRM API connectivity:**
```bash
# Test CRM API health endpoint
curl -f https://api.partsfinder.com/health/crm

# Test CRM connectivity directly
curl -X POST 'https://crm-ultra.example.com/api/health' \
  -H 'Authorization: Bearer $CRM_TOKEN'

# Check recent CRM calls in logs
kubectl logs -l app=api -n production --since=30m | grep -i crm
```

### Step 2: Check Sync Status

**Check CRM sync queue:**
```bash
# Check queue depth
kubectl exec -it rabbitmq-xxx -n production -- rabbitmqctl list_queues name messages

# Check CRM worker status
kubectl get pods -l app=crm-worker -n production

# Check worker logs
kubectl logs -l app=crm-worker -n production --tail=100 --since=30m
```

### Step 3: Check CRM Credentials

**Verify CRM API credentials:**
```bash
# Check credential configuration
kubectl get secret crm-credentials -n production -o yaml | grep -A 5 "token"

# Test credentials
curl -X GET 'https://crm-ultra.example.com/api/v1/customers/me' \
  -H 'Authorization: Bearer $CRM_TOKEN'

# Check token expiration
kubectl exec -it <api-pod> -n production -- echo $CRM_TOKEN_EXPIRES
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
CRM Integration Failures
    │
    ├─ CRM API unreachable?
    │   ├─ YES → Check network and CRM status
    │   └─ NO → Check API errors
    │
    ├─ Authentication errors?
    │   ├─ YES → Check credentials and tokens
    │   └─ NO → Check sync queue
    │
    ├─ Sync queue backlog?
    │   ├─ YES → Check worker status
    │   └─ NO → Check API rate limits
    │
    └─ Rate limiting errors?
        ├─ YES → Check rate limit configuration
        └─ NO → Check API contract changes
```

### Common Scenarios

#### Scenario 1: CRM API Unreachable

**Symptoms:**
- Connection timeouts
- DNS resolution failures
- Network unreachable errors

**Diagnosis:**
```bash
# Test network connectivity
kubectl exec -it <api-pod> -n production -- curl -v https://crm-ultra.example.com/api/health

# Check DNS resolution
kubectl exec -it <api-pod> -n production -- nslookup crm-ultra.example.com

# Check network policies
kubectl get networkpolicies -n production | grep crm

# Check CRM status page
curl https://status.crm-ultra.com/api/v2/status.json
```

**Common Causes:**
- CRM service down
- Network issues
- DNS resolution problems
- Firewall blocking
- CRM API endpoint changed

#### Scenario 2: Authentication Errors

**Symptoms:**
- 401 Unauthorized errors
- 403 Forbidden errors
- Invalid token errors

**Diagnosis:**
```bash
# Check authentication logs
kubectl logs -l app=api -n production --since=30m | grep -i "auth\|401\|403"

# Test credentials
curl -X POST 'https://crm-ultra.example.com/oauth/token' \
  -d "client_id=$CRM_CLIENT_ID&client_secret=$CRM_CLIENT_SECRET&grant_type=client_credentials"

# Check token expiration
kubectl exec -it <api-pod> -n production -- echo $CRM_TOKEN | cut -d'.' -f2 | base64 -d | jq .exp

# Check secret configuration
kubectl get secret crm-credentials -n production -o json | jq .data
```

**Common Causes:**
- Token expired
- API key revoked
- Credentials rotated without updating
- Authentication API changed
- Incorrect credentials in config

#### Scenario 3: Sync Queue Backlog

**Symptoms:**
- Queue depth increasing
- CRM workers not processing
- Data sync delays

**Diagnosis:**
```bash
# Check queue depth
kubectl exec -it rabbitmq-xxx -n production -- rabbitmqctl list_queues name messages consumers

# Check worker status
kubectl get pods -l app=crm-worker -n production

# Check worker logs for errors
kubectl logs -l app=crm-worker -n production --tail=100 --since=30m | grep -i error

# Check worker resource usage
kubectl top pods -l app=crm-worker -n production
```

**Common Causes:**
- Workers crashed or not running
- Processing errors
- High volume of changes
- CRM API slow or failing
- Resource exhaustion

#### Scenario 4: Rate Limiting

**Symptoms:**
- 429 Too Many Requests errors
- API throttling
- Intermittent failures

**Diagnosis:**
```bash
# Check rate limit headers
curl -v -X GET 'https://crm-ultra.example.com/api/v1/customers' \
  -H 'Authorization: Bearer $CRM_TOKEN' 2>&1 | grep -i "rate\|limit"

# Check recent API calls
kubectl logs -l app=api -n production --since=10m | grep -i crm | wc -l

# Check rate limit configuration
kubectl get configmap crm-config -n production -o yaml | grep rateLimit

# Check CRM API docs for rate limits
```

**Common Causes:**
- Exceeded API rate limits
- New customer signup spike
- Rate limit decreased by CRM
- Batching not configured
- Retry logic missing

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If CRM API Unreachable

**Option 1: Check CRM Status**
```bash
# Check CRM status page
curl https://status.crm-ultra.com/api/v2/status.json

# Contact CRM support if needed
# Use incident communication channel to notify CRM
```

**Option 2: Enable Offline Mode**
```bash
# Enable CRM offline mode (continue operations, sync later)
kubectl patch configmap crm-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/offlineMode", "value": "true"}]'

# Restart workers
kubectl rollout restart deployment/crm-worker -n production

# Monitor queue
watch -n 10 'kubectl exec -it rabbitmq-xxx -n production -- rabbitmqctl list_queues name messages'
```

**Option 3: Implement Circuit Breaker**
```bash
# Update circuit breaker configuration
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/crmCircuitBreakerEnabled", "value": "true"}]'

# Update timeout settings
kubectl patch configmap crm-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/timeout", "value": "30"}]'

# Restart applications
kubectl rollout restart deployment/api -n production
kubectl rollout restart deployment/crm-worker -n production
```

#### If Authentication Errors

**Option 1: Refresh API Token**
```bash
# Generate new token
NEW_TOKEN=$(curl -X POST 'https://crm-ultra.example.com/oauth/token' \
  -d "client_id=$CRM_CLIENT_ID&client_secret=$CRM_CLIENT_SECRET&grant_type=client_credentials" \
  | jq -r .access_token)

# Update secret
kubectl create secret generic crm-credentials \
  --from-literal=token="$NEW_TOKEN" \
  --from-literal=expires_at=$(date -d "+1 hour" +%s) \
  --dry-run=client -o yaml | kubectl apply -f - -n production

# Restart workers
kubectl rollout restart deployment/crm-worker -n production
```

**Option 2: Rotate Credentials**
```bash
# Update credentials in CRM portal
# Get new credentials from CRM admin

# Update secret
kubectl create secret generic crm-credentials \
  --from-literal=token="$NEW_TOKEN" \
  --from-literal=client_id="$NEW_CLIENT_ID" \
  --from-literal=client_secret="$NEW_CLIENT_SECRET" \
  --dry-run=client -o yaml | kubectl apply -f - -n production

# Restart applications
kubectl rollout restart deployment/api -n production
kubectl rollout restart deployment/crm-worker -n production
```

**Option 3: Use Backup Credentials**
```bash
# Check if backup credentials exist
kubectl get secret crm-credentials-backup -n production

# If exists, switch to backup
kubectl patch secret crm-credentials -n production --type=json \
  -p='[{"op": "replace", "path": "/stringData", "value": {"token": "$(kubectl get secret crm-credentials-backup -n production -o jsonpath='{.data.token}' | base64 -d)"}}]'

# Restart applications
kubectl rollout restart deployment/api -n production
```

#### If Sync Queue Backlog

**Option 1: Scale Up Workers**
```bash
# Increase worker replicas
kubectl scale deployment crm-worker --replicas=10 -n production

# Monitor processing
kubectl get pods -l app=crm-worker -n production

# Monitor queue depth
watch -n 5 'kubectl exec -it rabbitmq-xxx -n production -- rabbitmqctl list_queues name messages'
```

**Option 2: Fix Processing Errors**
```bash
# Check worker logs for specific errors
kubectl logs -l app=crm-worker -n production --tail=200

# If data format issue, implement data transformation
# Update worker code to handle errors gracefully

# Restart workers after fix
kubectl rollout restart deployment/crm-worker -n production
```

**Option 3: Prioritize Critical Syncs**
```bash
# Enable priority queue processing
kubectl patch configmap crm-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/priorityMode", "value": "true"}]'

# Restart workers
kubectl rollout restart deployment/crm-worker -n production

# Monitor critical syncs
kubectl logs -l app=crm-worker -n production -f | grep -i critical
```

#### If Rate Limiting

**Option 1: Implement Batching**
```bash
# Enable batch API calls
kubectl patch configmap crm-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/batchEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/batchSize", "value": "100"}]'

# Restart workers
kubectl rollout restart deployment/crm-worker -n production
```

**Option 2: Implement Exponential Backoff**
```bash
# Update retry configuration
kubectl patch configmap crm-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/retryEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/maxRetries", "value": "5"}] \
  -p=[{"op": "replace", "path": "/data/backoffMultiplier", "value": "2"}]'

# Restart workers
kubectl rollout restart deployment/crm-worker -n production
```

**Option 3: Throttle Outgoing Requests**
```bash
# Enable rate limiting
kubectl patch configmap crm-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/throttleEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/requestsPerSecond", "value": "10"}]'

# Restart workers
kubectl rollout restart deployment/crm-worker -n production
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why CRM integration failed
   - Document findings in RCA
   - Review CRM API documentation

2. **System Improvements:**
   - Add CRM API monitoring
   - Implement better error handling
   - Add rate limit monitoring
   - Implement alerting

3. **Infrastructure Improvements:**
   - Add CRM API health checks
   - Implement graceful degradation
   - Add backup integration options
   - Implement data validation

4. **Documentation:**
   - Update this runbook with lessons learned
   - Document CRM API contract
   - Create troubleshooting guide

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify CRM API Connectivity**
```bash
# Test CRM API health
curl -f https://api.partsfinder.com/health/crm

# Test CRM operations
curl -X GET 'https://crm-ultra.example.com/api/v1/customers/12345' \
  -H 'Authorization: Bearer $CRM_TOKEN'

# Operations should succeed
```

**Step 2: Verify Sync Queue**
```bash
# Check queue depth
kubectl exec -it rabbitmq-xxx -n production -- rabbitmqctl list_queues name messages

# Queue depth should be decreasing or stable
```

**Step 3: Verify Worker Status**
```bash
# Check worker pods
kubectl get pods -l app=crm-worker -n production

# All workers should be running and healthy
```

**Step 4: Verify Data Sync**
```bash
# Check for recent sync operations
kubectl logs -l app=crm-worker -n production --since=10m | grep -i "sync.*success"

# Sync operations should be successful
```

**Step 5: Verify Application Logs**
```bash
# Check for CRM errors
kubectl logs -l app=api -n production --since=10m | grep -i crm | grep -i error

# No CRM errors should be present
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 30 minutes
- Critical customer data loss suspected
- CRM service confirmed down
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 30 minutes)
3. Contact CRM support
4. Page Engineering Lead (after 1 hour)

---

## Related Information

**Related Runbooks:**
- [API Gateway Failures](./01-api-gateway-failures.md)
- [Application Server Failures](./03-application-server-failures.md)
- [Payment Processor Failures](./07-payment-processor-failures.md)

**Useful Commands:**
```bash
# Real-time CRM logs
kubectl logs -l app=crm-worker -n production -f

# Monitor queue depth
watch -n 5 'kubectl exec -it rabbitmq-xxx -n production -- rabbitmqctl list_queues name messages'

# Test CRM API
curl -X GET 'https://crm-ultra.example.com/api/v1/health' \
  -H 'Authorization: Bearer $CRM_TOKEN'
```

**Monitoring Dashboards:**
- CRM Integration Overview
- CRM Sync Queue
- CRM API Performance

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Jessica Lewis (API Team)
**Next Review Date:** 2024-04-15
