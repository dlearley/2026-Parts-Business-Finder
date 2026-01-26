# Runbook: Payment Processor Failures

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving payment processor integration failures at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Payment gateway 100% down for 5 minutes
- All payment transactions failing
- Financial data loss suspected

**Warning Alerts (P1/P2):**
- Payment gateway error rate > 25% for 10 minutes
- Payment processing delays > 5 minutes
- Partial payment failures (some processors working, others not)
- Payment callback/webhook failures

### Manual Detection Indicators
- Customers unable to complete purchases
- Support tickets about payment issues
- Frontend showing payment errors
- Revenue dashboard showing decline in completed transactions
- Payment provider status page alerts

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check payment gateway health:**
```bash
# Test payment gateway health endpoint
curl -f https://api.partsfinder.com/health/payments

# Test direct connection to payment providers
curl -X POST 'https://api.stripe.com/v1/charges' \
  -u 'sk_test_xxx:' -d 'amount=100&currency=usd&source=tok_visa'

# Check payment service logs
kubectl logs -l app=payment-service -n production --tail=50 --since=10m
```

**Expected Results:**
- Health endpoint: 200 OK
- Payment provider API: Responsive
- No error logs

### Step 2: Determine Scope

**Check which payment processors are affected:**
```bash
# Check each payment processor status
for processor in "stripe" "paypal" "authorize"; do
  echo "Testing $processor:"
  kubectl logs -l app=payment-service -n production --since=10m | grep -i "$processor" | grep -i error
  echo "---"
done

# Check payment metrics
kubectl exec -it <payment-pod> -n production -- curl localhost:8080/metrics | grep payment
```

**Check error rates:**
```bash
# Query payment error rates
kubectl logs -l app=api -n production --since=30m | \
  jq -r 'select(.endpoint=="/v1/payments") | .status' | \
  sort | uniq -c | sort -rn
```

### Step 3: Check Recent Changes

**Check recent deployments:**
```bash
# Check payment service deployment history
kubectl rollout history deployment/payment-service -n production

# Check recent code changes
git log --since="1 day ago" --all -- "services/payment/" --pretty=format:"%h %ad %s"

# Check configuration changes
kubectl get configmap payment-config -n production -o yaml | diff -u /path/to/backup.yaml -
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Payment Processor Failures
    │
    ├─ All processors failing?
    │   ├─ YES → Check payment service infrastructure
    │   └─ NO → Check specific processor
    │
    ├─ Authentication/API key issues?
    │   ├─ YES → Check credentials and API keys
    │   └─ NO → Check connectivity
    │
    ├─ Network/timeout issues?
    │   ├─ YES → Check network and timeouts
    │   └─ NO → Check payment provider status
    │
    ├─ Provider service down?
    │   ├─ YES → Check provider status page
    │   └─ NO → Check webhook/callback issues
    │
    └─ Rate limiting errors?
        ├─ YES → Check rate limits
        └─ NO → Check configuration
```

### Common Scenarios

#### Scenario 1: All Payment Processors Down

**Symptoms:**
- All payment methods failing
- Payment service errors
- No payments processing

**Diagnosis:**
```bash
# Check payment service pod status
kubectl get pods -l app=payment-service -n production

# Check payment service logs
kubectl logs -l app=payment-service -n production --tail=100

# Check payment service health
curl -f https://api.partsfinder.com/health/payments

# Check if payment service can reach payment providers
kubectl exec -it <payment-pod> -n production -- curl -v https://api.stripe.com
```

**Common Causes:**
- Payment service crashed
- Network connectivity issues
- Configuration errors
- SSL certificate issues
- Payment service deployment failure

#### Scenario 2: Single Processor Failure (e.g., Stripe Only)

**Symptoms:**
- Only one payment method failing
- Other payment methods working
- Specific provider errors in logs

**Diagnosis:**
```bash
# Check specific processor logs
kubectl logs -l app=payment-service -n production --since=30m | grep -i stripe

# Test direct connection to processor
curl -X POST 'https://api.stripe.com/v1/charges' \
  -u 'sk_test_xxx:' -d 'amount=100&currency=usd&source=tok_visa'

# Check processor credentials
kubectl get secret stripe-credentials -n production -o yaml | grep -A 5 "secret-key"

# Check processor status page
curl https://status.stripe.com/api/v2/status.json
```

**Common Causes:**
- API key expired or revoked
- Processor service issues
- Credential rotation issue
- API contract changed
- Rate limiting by processor

#### Scenario 3: Authentication/API Key Errors

**Symptoms:**
- 401 Unauthorized errors
- 403 Forbidden errors
- Invalid API key errors

**Diagnosis:**
```bash
# Check payment service logs for auth errors
kubectl logs -l app=payment-service -n production --since=30m | grep -iE "401|403|unauthorized|forbidden"

# Test credentials manually
STRIPE_KEY=$(kubectl get secret stripe-credentials -n production -o jsonpath='{.data.secret-key}' | base64 -d)
curl -X GET https://api.stripe.com/v1/account -u "$STRIPE_KEY:"

# Check all payment processor secrets
kubectl get secrets -n production | grep -i payment

# Check secret age (recent rotation?)
kubectl get secret stripe-credentials -n production -o jsonpath='{.metadata.creationTimestamp}'
```

**Common Causes:**
- API key expired
- API key revoked in payment processor dashboard
- Credential rotation not updated in Kubernetes
- Wrong environment (test vs prod)
- Secret corrupted

#### Scenario 4: Network/Timeout Issues

**Symptoms:**
- Connection timeout errors
- Slow payment processing
- Intermittent failures

**Diagnosis:**
```bash
# Test network connectivity
kubectl exec -it <payment-pod> -n production -- curl -v -m 5 https://api.stripe.com

# Check network policies
kubectl get networkpolicies -n production

# Check DNS resolution
kubectl exec -it <payment-pod> -n production -- nslookup api.stripe.com

# Check payment service timeout settings
kubectl get configmap payment-config -n production -o yaml | grep timeout

# Traceroute from payment pod
kubectl exec -it <payment-pod> -n production -- traceroute api.stripe.com
```

**Common Causes:**
- Network issues
- Firewall blocking
- DNS resolution issues
- Timeout configuration too aggressive
- Payment provider network issues

#### Scenario 5: Webhook/Callback Failures

**Symptoms:**
- Payment processed but not updated in system
- Status mismatches
- Callback URL errors

**Diagnosis:**
```bash
# Check webhook logs
kubectl logs -l app=webhook-receiver -n production --since=30m

# Check payment status vs webhook status
# Query database for payments with status=processing

# Check if webhook endpoint is reachable
curl -f https://api.partsfinder.com/webhooks/stripe

# Check webhook signature validation
kubectl logs -l app=webhook-receiver -n production --since=30m | grep -i "signature\|webhook"
```

**Common Causes:**
- Webhook URL unreachable
- Signature validation failure
- Webhook endpoint errors
- Payment provider callback delays
- Webhook retry limits exceeded

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If All Payment Processors Down

**Option 1: Restart Payment Service**
```bash
# Restart payment service pods
kubectl rollout restart deployment/payment-service -n production

# Monitor rollout
kubectl rollout status deployment/payment-service -n production

# Verify health
curl -f https://api.partsfinder.com/health/payments
```

**Option 2: Rollback Last Deployment**
```bash
# Check rollout history
kubectl rollout history deployment/payment-service -n production

# Rollback to previous version
kubectl rollout undo deployment/payment-service -n production

# Monitor rollback
kubectl rollout status deployment/payment-service -n production
```

**Option 3: Enable Maintenance Mode**
```bash
# ⚠️ Use only if payments completely broken
kubectl patch configmap app-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/maintenanceMode", "value": "true"}]'

# Display message to customers
# Update frontend to show maintenance message
```

#### If Single Processor Failure

**Option 1: Switch to Backup Processor**
```bash
# Enable backup payment processor
kubectl patch configmap payment-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/primaryProcessor", "value": "paypal"}] \
  -p=[{"op": "replace", "path": "/data/backupProcessor", "value": "stripe"}]'

# Restart payment service
kubectl rollout restart deployment/payment-service -n production

# Verify payment flow
curl -f https://api.partsfinder.com/health/payments
```

**Option 2: Temporarily Disable Failing Processor**
```bash
# Disable failing processor
kubectl patch configmap payment-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/stripeEnabled", "value": "false"}]'

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

**Option 3: Contact Payment Provider**
```bash
# Check provider status
curl https://status.stripe.com/api/v2/status.json

# Contact provider support
# Use incident communication channel to notify team
```

#### If Authentication/API Key Errors

**Option 1: Refresh API Key**
```bash
# Generate new API key from payment processor dashboard
# Update secret with new key
kubectl create secret generic stripe-credentials \
  --from-literal=secret-key='sk_new_key_xxx' \
  --from-literal=public-key='pk_new_key_xxx' \
  --dry-run=client -o yaml | kubectl apply -f - -n production

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

**Option 2: Use Backup Credentials**
```bash
# Check if backup credentials exist
kubectl get secret stripe-credentials-backup -n production

# Switch to backup
kubectl patch secret stripe-credentials -n production --type=json \
  -p='[{"op": "replace", "path": "/data/secret-key", "value": "$(kubectl get secret stripe-credentials-backup -n production -o jsonpath='{.data.secret-key}' | base64 -d)"}]'

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

**Option 3: Use Test Environment Keys (Emergency Only)**
```bash
# ⚠️ EMERGENCY ONLY - Use test keys to restore service
# Note: This will process test payments, not real charges
kubectl create secret generic stripe-credentials \
  --from-literal=secret-key='sk_test_xxx' \
  --from-literal=public-key='pk_test_xxx' \
  --dry-run=client -o yaml | kubectl apply -f - -n production

# Restart payment service
kubectl rollout restart deployment/payment-service -n production

# IMPORTANT: Track all test payments for later reconciliation
```

#### If Network/Timeout Issues

**Option 1: Increase Timeout Settings**
```bash
# Update timeout configuration
kubectl patch configmap payment-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/timeout", "value": "30"}] \
  -p=[{"op": "replace", "path": "/data/connectTimeout", "value": "10"}]

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

**Option 2: Enable Retry Logic**
```bash
# Update retry configuration
kubectl patch configmap payment-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/retryEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/maxRetries", "value": "3"}] \
  -p=[{"op": "replace", "path": "/data/backoffMultiplier", "value": "2"}]

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

**Option 3: Route Through Proxy**
```bash
# Configure payment service to use proxy
kubectl patch configmap payment-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/proxyEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/proxyUrl", "value": "http://proxy-server:8080"}]'

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

#### If Webhook/Callback Failures

**Option 1: Implement Payment Status Polling**
```bash
# Enable polling as backup to webhooks
kubectl patch configmap payment-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/pollingEnabled", "value": "true"}] \
  -p=[{"op": "replace", "path": "/data/pollingInterval", "value": "300"}]

# Restart payment service
kubectl rollout restart deployment/payment-service -n production
```

**Option 2: Verify Webhook Endpoint**
```bash
# Test webhook endpoint
curl -X POST https://api.partsfinder.com/webhooks/stripe \
  -H 'Content-Type: application/json' \
  -d '{"id": "evt_test", "type": "charge.succeeded"}'

# If failing, check endpoint logs
kubectl logs -l app=webhook-receiver -n production --tail=50
```

**Option 3: Reconcile Payment Status**
```bash
# Trigger payment status reconciliation
kubectl exec -it <payment-pod> -n production -- python /app/scripts/reconcile_payments.py

# Or trigger via API
curl -X POST 'https://api.partsfinder.com/admin/payments/reconcile' \
  -H 'Authorization: Bearer <admin-token>'

# Monitor reconciliation logs
kubectl logs -l app=payment-service -n production -f
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why payment processing failed
   - Document findings in RCA
   - Review payment processor integration

2. **System Improvements:**
   - Add payment gateway monitoring
   - Implement payment reconciliation
   - Add circuit breakers
   - Improve error handling

3. **Infrastructure Improvements:**
   - Add multiple payment processors
   - Implement graceful degradation
   - Add webhook retry logic
   - Implement payment queuing

4. **Process Improvements:**
   - Improve credential rotation procedures
   - Add payment testing in CI/CD
   - Implement canary deployments
   - Update runbooks

5. **Compliance:**
   - Ensure PCI compliance
   - Document payment data handling
   - Review audit logs
   - Implement payment fraud detection

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Payment Service Health**
```bash
# Check payment service health
curl -f https://api.partsfinder.com/health/payments

# All health checks should pass
```

**Step 2: Verify Payment Processing**
```bash
# Test payment with small amount (test mode)
curl -X POST 'https://api.partsfinder.com/v1/payments' \
  -H 'Content-Type: application/json' \
  -d '{"amount": 100, "currency": "usd", "source": "tok_visa"}'

# Payment should be processed successfully
```

**Step 3: Verify Multiple Processors**
```bash
# Test each payment processor
# Test Stripe
curl -X POST 'https://api.partsfinder.com/v1/payments' \
  -H 'Content-Type: application/json' \
  -d '{"amount": 100, "processor": "stripe"}'

# Test PayPal
curl -X POST 'https://api.partsfinder.com/v1/payments' \
  -H 'Content-Type: application/json' \
  -d '{"amount": 100, "processor": "paypal"}'
```

**Step 4: Verify Error Rates**
```bash
# Check payment error logs
kubectl logs -l app=payment-service -n production --since=10m | grep -i error

# Error rate should be < 1%
```

**Step 5: Verify Webhook Processing**
```bash
# Check webhook logs
kubectl logs -l app=webhook-receiver -n production --since=10m

# Webhooks should be processing normally
```

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Payment data loss suspected or confirmed
- Revenue impact > $10,000/hour
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 15 minutes)
3. Page Engineering Lead (after 30 minutes)
4. VP Engineering (after 1 hour)
5. Payment Provider Support (parallel)
6. CFO/Finance (for revenue impact)

---

## Related Information

**Related Runbooks:**
- [API Gateway Failures](./01-api-gateway-failures.md)
- [Application Server Failures](./03-application-server-failures.md)
- [CRM Integration Failures](./06-crm-integration-failures.md)

**Useful Commands:**
```bash
# Real-time payment logs
kubectl logs -l app=payment-service -n production -f

# Monitor payment metrics
kubectl exec -it <payment-pod> -n production -- curl localhost:8080/metrics | grep payment

# Test payment endpoint
curl -f https://api.partsfinder.com/health/payments
```

**Monitoring Dashboards:**
- Payment Gateway Overview
- Payment Transaction Volume
- Payment Error Rates
- Payment Provider Status

**Payment Provider Status Pages:**
- Stripe: https://status.stripe.com
- PayPal: https://status.paypal.com
- Authorize.Net: https://status.authorize.net

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Jessica Lewis (API Team)
**Next Review Date:** 2024-04-15

---

## Important Notes

⚠️ **Financial Impact:**
- Every minute of payment downtime represents direct revenue loss
- Document all affected transactions for reconciliation
- Consider compensation for customers affected

⚠️ **Compliance:**
- Payment failures must be documented for audit purposes
- Ensure PCI DSS compliance is maintained
- Work with legal team for customer communications

⚠️ **Customer Impact:**
- Communicate with customers proactively
- Provide clear instructions for retrying payments
- Monitor for customer frustration and support tickets
