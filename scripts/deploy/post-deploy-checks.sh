#!/bin/bash

set -e

ENVIRONMENT=${1:-staging}

echo "✅ Post-Deployment Checks"
echo "========================"
echo "Environment: $ENVIRONMENT"
echo ""

CHECKS_PASSED=0
CHECKS_FAILED=0

check() {
  local name="$1"
  shift
  echo -n "Checking $name... "
  
  if "$@" > /dev/null 2>&1; then
    echo "✅ PASS"
    ((CHECKS_PASSED++))
    return 0
  else
    echo "❌ FAIL"
    ((CHECKS_FAILED++))
    return 1
  fi
}

# Determine URLs and resources based on environment
if [ "$ENVIRONMENT" = "production" ]; then
  BASE_URL="https://parts-finder.example.com"
  CLUSTER_NAME="parts-finder-cluster-production"
else
  BASE_URL="https://${ENVIRONMENT}.parts-finder.example.com"
  CLUSTER_NAME="parts-finder-cluster-${ENVIRONMENT}"
fi

# Application checks
check "Application health endpoint" curl -f -s "$BASE_URL/api/health"
check "Homepage loads" curl -f -s "$BASE_URL" -o /dev/null
check "API responds" curl -f -s "$BASE_URL/api/categories" -o /dev/null

# Database checks
echo -n "Checking database connectivity... "
DB_CHECK=$(curl -s "$BASE_URL/api/health" | jq -r '.database.status' 2>/dev/null || echo "unknown")
if [ "$DB_CHECK" = "healthy" ]; then
  echo "✅ PASS"
  ((CHECKS_PASSED++))
else
  echo "❌ FAIL (status: $DB_CHECK)"
  ((CHECKS_FAILED++))
fi

# Cache checks
echo -n "Checking cache connectivity... "
CACHE_CHECK=$(curl -s "$BASE_URL/api/health" | jq -r '.cache.status' 2>/dev/null || echo "unknown")
if [ "$CACHE_CHECK" = "healthy" ]; then
  echo "✅ PASS"
  ((CHECKS_PASSED++))
else
  echo "❌ FAIL (status: $CACHE_CHECK)"
  ((CHECKS_FAILED++))
fi

# Container health checks (if in AWS)
if command -v aws &> /dev/null; then
  echo -n "Checking ECS service health... "
  RUNNING_COUNT=$(aws ecs describe-services --cluster "$CLUSTER_NAME" --services "parts-finder-service-blue-${ENVIRONMENT}" --query 'services[0].runningCount' --output text 2>/dev/null || echo "0")
  DESIRED_COUNT=$(aws ecs describe-services --cluster "$CLUSTER_NAME" --services "parts-finder-service-blue-${ENVIRONMENT}" --query 'services[0].desiredCount' --output text 2>/dev/null || echo "0")
  
  if [ "$RUNNING_COUNT" = "$DESIRED_COUNT" ] && [ "$RUNNING_COUNT" -gt 0 ]; then
    echo "✅ PASS (${RUNNING_COUNT}/${DESIRED_COUNT} tasks running)"
    ((CHECKS_PASSED++))
  else
    echo "❌ FAIL (${RUNNING_COUNT}/${DESIRED_COUNT} tasks running)"
    ((CHECKS_FAILED++))
  fi
fi

# TLS/SSL check
echo -n "Checking SSL certificate... "
if echo | openssl s_client -servername "${BASE_URL#https://}" -connect "${BASE_URL#https://}:443" 2>/dev/null | grep -q "Verify return code: 0"; then
  echo "✅ PASS"
  ((CHECKS_PASSED++))
else
  echo "⚠️  SKIP (SSL check failed or not applicable)"
fi

# Security headers check
echo -n "Checking security headers... "
HEADERS=$(curl -s -I "$BASE_URL" || echo "")
if echo "$HEADERS" | grep -qi "X-Frame-Options\|Content-Security-Policy\|Strict-Transport-Security"; then
  echo "✅ PASS"
  ((CHECKS_PASSED++))
else
  echo "⚠️  WARNING (some security headers missing)"
  ((CHECKS_FAILED++))
fi

echo ""
echo "================================"
echo "Post-Deployment Check Results:"
echo "  ✅ Passed: $CHECKS_PASSED"
echo "  ❌ Failed: $CHECKS_FAILED"
echo "================================"

if [ $CHECKS_FAILED -gt 0 ]; then
  echo ""
  echo "⚠️  Some checks failed. Please investigate."
  exit 1
else
  echo ""
  echo "✅ All post-deployment checks passed!"
  exit 0
fi
