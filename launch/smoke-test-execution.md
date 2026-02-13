# Smoke Test Suite Execution

**Platform:** 2026-Parts-Business-Finder  
**Phase:** 14.1.2 - Pre-Launch Smoke Tests  
**Environment:** Production  
**Execution Date:** 2026-01-XX

---

## Overview

This document outlines the critical path smoke tests to be executed before production launch. All tests must pass before the platform can be considered ready for go-live.

---

## Pre-Launch Smoke Tests

### Test Environment Configuration

```bash
# Environment variables
export API_URL="https://api.parts-finder.com"
export FRONTEND_URL="https://parts-finder.com"
export TEST_EMAIL="smoke-test@example.com"
export TEST_PASSWORD="[REDACTED]"
export FAILED=0
```

---

## Critical Path Test Suite

### Test 1: Health Check

**Purpose:** Verify the API health endpoint is responding

```bash
echo "Test 1: Health Check..."
if curl -sf "${API_URL}/health" > /dev/null; then
  echo "✅ Health check passed"
else
  echo "❌ Health check FAILED"
  ((FAILED++))
fi
```

**Expected Result:** HTTP 200 with healthy status

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 2: Authentication

**Purpose:** Verify users can authenticate and receive valid tokens

```bash
echo "Test 2: Authentication..."
TOKEN=$(curl -sf -X POST "${API_URL}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${TEST_EMAIL}\",\"password\":\"${TEST_PASSWORD}\"}" | jq -r '.token')

if [ -n "$TOKEN" ] && [ "$TOKEN" != "null" ]; then
  echo "✅ Authentication passed"
  export TOKEN
else
  echo "❌ Authentication FAILED"
  ((FAILED++))
fi
```

**Expected Result:** Valid JWT token returned

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 3: Parts Search

**Purpose:** Verify parts search functionality is working

```bash
echo "Test 3: Parts Search..."
if curl -sf "${API_URL}/api/parts?query=brake" \
  -H "Authorization: Bearer ${TOKEN}" > /dev/null; then
  echo "✅ Parts search passed"
else
  echo "❌ Parts search FAILED"
  ((FAILED++))
fi
```

**Expected Result:** HTTP 200 with search results

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 4: Order Creation

**Purpose:** Verify orders can be created successfully

```bash
echo "Test 4: Order Creation..."
ORDER=$(curl -sf -X POST "${API_URL}/api/orders" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d '{"partId":"123","quantity":1}' | jq -r '.orderId')

if [ -n "$ORDER" ] && [ "$ORDER" != "null" ]; then
  echo "✅ Order creation passed"
  export ORDER_ID=$ORDER
else
  echo "❌ Order creation FAILED"
  ((FAILED++))
fi
```

**Expected Result:** Order created with valid ID

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 5: Database Connectivity

**Purpose:** Verify application can connect to database

```bash
echo "Test 5: Database Connectivity..."
DB_STATUS=$(kubectl exec -n parts-finder <pod-name> -- \
  node -e "require('./db').query('SELECT 1').then(() => console.log('OK')).catch(() => console.log('FAIL'))")

if [ "$DB_STATUS" = "OK" ]; then
  echo "✅ Database connectivity passed"
else
  echo "❌ Database connectivity FAILED"
  ((FAILED++))
fi
```

**Expected Result:** Database connection successful

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 6: Cache Connectivity

**Purpose:** Verify application can connect to Redis cache

```bash
echo "Test 6: Cache Connectivity..."
CACHE_STATUS=$(kubectl exec -n parts-finder <pod-name> -- \
  node -e "require('./cache').set('test','value').then(() => console.log('OK')).catch(() => console.log('FAIL'))")

if [ "$CACHE_STATUS" = "OK" ]; then
  echo "✅ Cache connectivity passed"
else
  echo "❌ Cache connectivity FAILED"
  ((FAILED++))
fi
```

**Expected Result:** Cache read/write successful

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 7: Background Jobs

**Purpose:** Verify background job processing is working

```bash
echo "Test 7: Background Jobs..."
JOB_ID=$(curl -sf -X POST "${API_URL}/api/jobs/test" \
  -H "Authorization: Bearer ${TOKEN}" | jq -r '.jobId')

sleep 5

JOB_STATUS=$(curl -sf "${API_URL}/api/jobs/${JOB_ID}" \
  -H "Authorization: Bearer ${TOKEN}" | jq -r '.status')

if [ "$JOB_STATUS" = "completed" ]; then
  echo "✅ Background jobs passed"
else
  echo "❌ Background jobs FAILED"
  ((FAILED++))
fi
```

**Expected Result:** Job completed successfully

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 8: Frontend Load

**Purpose:** Verify frontend application loads correctly

```bash
echo "Test 8: Frontend Load..."
FRONTEND_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${FRONTEND_URL}")

if [ "$FRONTEND_STATUS" = "200" ]; then
  echo "✅ Frontend load passed"
else
  echo "❌ Frontend load FAILED"
  ((FAILED++))
fi
```

**Expected Result:** HTTP 200 with frontend content

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 9: API Documentation

**Purpose:** Verify API documentation is accessible

```bash
echo "Test 9: API Documentation..."
DOCS_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/docs")

if [ "$DOCS_STATUS" = "200" ]; then
  echo "✅ API documentation passed"
else
  echo "❌ API documentation FAILED"
  ((FAILED++))
fi
```

**Expected Result:** HTTP 200 with API documentation

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

### Test 10: Metrics Endpoint

**Purpose:** Verify metrics collection is operational

```bash
echo "Test 10: Metrics Endpoint..."
METRICS_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/metrics")

if [ "$METRICS_STATUS" = "200" ]; then
  echo "✅ Metrics endpoint passed"
else
  echo "❌ Metrics endpoint FAILED"
  ((FAILED++))
fi
```

**Expected Result:** HTTP 200 with Prometheus metrics

**Actual Result:** _________________

**Status:** [ ] PASS / [ ] FAIL

---

## Complete Test Script

```bash
#!/bin/bash
# Critical Path Smoke Test Suite
# Run this script to execute all smoke tests

set -e

echo "🧪 Running Pre-Launch Smoke Tests..."
echo "======================================"
echo "Environment: Production"
echo "API URL: ${API_URL}"
echo "Start Time: $(date)"
echo "======================================"
echo ""

API_URL="https://api.parts-finder.com"
FAILED=0

# Test 1: Health Check
echo "Test 1: Health Check..."
if curl -sf "${API_URL}/health" > /dev/null; then
  echo "✅ Health check passed"
else
  echo "❌ Health check FAILED"
  ((FAILED++))
fi

# Test 2: Authentication
echo "Test 2: Authentication..."
TOKEN=$(curl -sf -X POST "${API_URL}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"testpass"}' | jq -r '.token')

if [ -n "$TOKEN" ] && [ "$TOKEN" != "null" ]; then
  echo "✅ Authentication passed"
else
  echo "❌ Authentication FAILED"
  ((FAILED++))
fi

# Test 3: Parts Search
echo "Test 3: Parts Search..."
if curl -sf "${API_URL}/api/parts?query=brake" -H "Authorization: Bearer ${TOKEN}" > /dev/null; then
  echo "✅ Parts search passed"
else
  echo "❌ Parts search FAILED"
  ((FAILED++))
fi

# Test 4: Order Creation
echo "Test 4: Order Creation..."
ORDER=$(curl -sf -X POST "${API_URL}/api/orders" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d '{"partId":"123","quantity":1}' | jq -r '.orderId')

if [ -n "$ORDER" ] && [ "$ORDER" != "null" ]; then
  echo "✅ Order creation passed"
else
  echo "❌ Order creation FAILED"
  ((FAILED++))
fi

# Test 5: Database Connectivity
echo "Test 5: Database Connectivity..."
DB_STATUS=$(kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./db').query('SELECT 1').then(() => console.log('OK')).catch(() => console.log('FAIL'))" 2>/dev/null)

if [ "$DB_STATUS" = "OK" ]; then
  echo "✅ Database connectivity passed"
else
  echo "❌ Database connectivity FAILED"
  ((FAILED++))
fi

# Test 6: Cache Connectivity
echo "Test 6: Cache Connectivity..."
CACHE_STATUS=$(kubectl exec -n parts-finder deployment/parts-finder-api -- \
  node -e "require('./cache').set('test','value').then(() => console.log('OK')).catch(() => console.log('FAIL'))" 2>/dev/null)

if [ "$CACHE_STATUS" = "OK" ]; then
  echo "✅ Cache connectivity passed"
else
  echo "❌ Cache connectivity FAILED"
  ((FAILED++))
fi

# Test 7: Background Jobs
echo "Test 7: Background Jobs..."
JOB_ID=$(curl -sf -X POST "${API_URL}/api/jobs/test" \
  -H "Authorization: Bearer ${TOKEN}" | jq -r '.jobId')

sleep 5

JOB_STATUS=$(curl -sf "${API_URL}/api/jobs/${JOB_ID}" \
  -H "Authorization: Bearer ${TOKEN}" | jq -r '.status')

if [ "$JOB_STATUS" = "completed" ]; then
  echo "✅ Background jobs passed"
else
  echo "❌ Background jobs FAILED"
  ((FAILED++))
fi

# Test 8: Frontend Load
echo "Test 8: Frontend Load..."
FRONTEND_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "https://parts-finder.com")

if [ "$FRONTEND_STATUS" = "200" ]; then
  echo "✅ Frontend load passed"
else
  echo "❌ Frontend load FAILED"
  ((FAILED++))
fi

# Test 9: API Documentation
echo "Test 9: API Documentation..."
DOCS_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/docs")

if [ "$DOCS_STATUS" = "200" ]; then
  echo "✅ API documentation passed"
else
  echo "❌ API documentation FAILED"
  ((FAILED++))
fi

# Test 10: Metrics Endpoint
echo "Test 10: Metrics Endpoint..."
METRICS_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/metrics")

if [ "$METRICS_STATUS" = "200" ]; then
  echo "✅ Metrics endpoint passed"
else
  echo "❌ Metrics endpoint FAILED"
  ((FAILED++))
fi

# Final Result
echo ""
echo "=========================================="
echo "End Time: $(date)"
echo "=========================================="
if [ $FAILED -eq 0 ]; then
  echo "✅ ALL SMOKE TESTS PASSED - Ready for launch!"
  exit 0
else
  echo "❌ $FAILED TEST(S) FAILED - Address issues before launch"
  exit 1
fi
```

---

## Acceptance Criteria

- [ ] 100% of critical path tests pass
- [ ] All blocking issues resolved
- [ ] No P1/P2 bugs open
- [ ] Test execution time < 5 minutes

---

## Execution Log

| Test # | Test Name | Status | Duration | Notes |
|--------|-----------|--------|----------|-------|
| 1 | Health Check | | | |
| 2 | Authentication | | | |
| 3 | Parts Search | | | |
| 4 | Order Creation | | | |
| 5 | Database Connectivity | | | |
| 6 | Cache Connectivity | | | |
| 7 | Background Jobs | | | |
| 8 | Frontend Load | | | |
| 9 | API Documentation | | | |
| 10 | Metrics Endpoint | | | |

**Total Duration:** _________________

**Final Result:** [ ] PASS / [ ] FAIL

**Executed By:** _________________

**Date:** _________________

---

## Failed Test Details

If any tests failed, document details here:

```
[Document each failure with:
 - Error message
 - Root cause (if known)
 - Resolution steps
 - Retest result]
```
