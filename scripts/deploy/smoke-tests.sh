#!/bin/bash

set -e

ENVIRONMENT=${1:-staging}

echo "🧪 Running Smoke Tests"
echo "====================="
echo "Environment: $ENVIRONMENT"
echo ""

# Determine URL based on environment
if [ "$ENVIRONMENT" = "production" ]; then
  BASE_URL="https://parts-finder.example.com"
else
  BASE_URL="https://$ENVIRONMENT.parts-finder.example.com"
fi

echo "🔗 Testing URL: $BASE_URL"
echo ""

# Test counter
PASSED=0
FAILED=0

test_endpoint() {
  local name="$1"
  local path="$2"
  local expected_codes="${3:-200}"

  echo -n "Testing $name... "

  response=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$path" || echo "000")

  IFS=',' read -ra codes <<< "$expected_codes"
  for c in "${codes[@]}"; do
    c="${c// /}"
    if [ "$response" = "$c" ]; then
      echo "✅ PASS (HTTP $response)"
      ((PASSED++))
      return 0
    fi
  done

  echo "❌ FAIL (HTTP $response, expected one of: $expected_codes)"
  ((FAILED++))
  return 0
}

# Health check
test_endpoint "Health Check" "/api/health" "200"

# Homepage
test_endpoint "Homepage" "/" "200"

# API endpoints
test_endpoint "Search API" "/api/parts/search?q=engine" "200"
test_endpoint "Categories API" "/api/categories" "200"

# Authentication endpoints
test_endpoint "Login Page" "/login" "200"
test_endpoint "Signup Page" "/signup" "200"

# Static assets
test_endpoint "Favicon" "/favicon.ico" "200"

# Protected routes (should redirect or return 401)
test_endpoint "Dashboard (unauthorized)" "/dashboard" "302,401"

echo ""
echo "================================"
echo "Smoke Test Results:"
echo "  ✅ Passed: $PASSED"
echo "  ❌ Failed: $FAILED"
echo "================================"

if [ $FAILED -gt 0 ]; then
  echo ""
  echo "❌ Smoke tests failed!"
  exit 1
else
  echo ""
  echo "✅ All smoke tests passed!"
  exit 0
fi
