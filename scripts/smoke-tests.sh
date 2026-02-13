#!/bin/bash
# Smoke Test Suite for Parts-Finder Platform
# Usage: ./smoke-tests.sh [--environment production|staging]

set -e

ENVIRONMENT="${1:-production}"
API_URL="https://api.parts-finder.com"
FAILED=0

echo "🧪 Smoke Test Suite - $ENVIRONMENT"
echo "=================================="
echo "Timestamp: $(date)"
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

print_pass() {
  echo -e "${GREEN}✅ $1${NC}"
}

print_fail() {
  echo -e "${RED}❌ $1${NC}"
  FAILED=1
}

print_warn() {
  echo -e "${YELLOW}⚠️  $1${NC}"
}

# Test 1: Health Check
echo "Test 1: Health Check..."
if curl -sf "${API_URL}/health" > /dev/null 2>&1; then
  print_pass "Health endpoint responding"
else
  print_fail "Health endpoint failed"
fi

# Test 2: Version Check
echo "Test 2: Version Check..."
VERSION=$(curl -sf "${API_URL}/version" 2>/dev/null | jq -r '.version // empty')
if [ -n "$VERSION" ]; then
  print_pass "Version endpoint responding: $VERSION"
else
  print_fail "Version endpoint failed"
fi

# Test 3: API Endpoints
echo "Test 3: API Endpoints..."
ENDPOINTS=(
  "/api/parts?query=test"
  "/api/parts/123"
  "/api/auth/login"
  "/api/orders"
)

for endpoint in "${ENDPOINTS[@]}"; do
  STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}${endpoint}" 2>/dev/null || echo "000")
  if [ "$STATUS" = "200" ] || [ "$STATUS" = "401" ] || [ "$STATUS" = "404" ]; then
    echo "   $endpoint: OK ($STATUS)"
  else
    echo "   $endpoint: FAIL ($STATUS)"
    FAILED=1
  fi
done

# Test 4: Frontend Load
echo "Test 4: Frontend Load..."
FRONTEND_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "https://parts-finder.com" 2>/dev/null || echo "000")
if [ "$FRONTEND_STATUS" = "200" ]; then
  print_pass "Frontend loading successfully"
else
  print_fail "Frontend load failed: $FRONTEND_STATUS"
fi

# Test 5: Documentation
echo "Test 5: API Documentation..."
DOCS_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/docs" 2>/dev/null || echo "000")
if [ "$DOCS_STATUS" = "200" ]; then
  print_pass "API documentation accessible"
else
  print_fail "API documentation failed: $DOCS_STATUS"
fi

# Test 6: Metrics Endpoint
echo "Test 6: Metrics Endpoint..."
METRICS_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/metrics" 2>/dev/null || echo "000")
if [ "$METRICS_STATUS" = "200" ]; then
  print_pass "Metrics endpoint responding"
else
  print_fail "Metrics endpoint failed: $METRICS_STATUS"
fi

# Test 7: Database Connectivity (if available)
echo "Test 7: Database Connectivity..."
if command -v kubectl &> /dev/null; then
  DB_RESULT=$(kubectl exec -n parts-finder deployment/parts-finder-api -- \
    sh -c 'node -e "require(\"./db\").query(\"SELECT 1\").then(() => console.log(\"OK\")).catch(() => console.log(\"FAIL\"))"' 2>/dev/null || echo "FAIL")
  if [ "$DB_RESULT" = "OK" ]; then
    print_pass "Database connectivity confirmed"
  else
    print_fail "Database connectivity failed"
  fi
else
  print_warn "kubectl not available, skipping DB test"
fi

# Test 8: Response Time
echo "Test 8: Response Time..."
RESPONSE_TIME=$(curl -sf -o /dev/null -w "%{time_total}" "${API_URL}/health" 2>/dev/null || echo "999")
RESPONSE_MS=$(echo "$RESPONSE_TIME * 1000" | bc -l 2>/dev/null || echo "999999")
if (( $(echo "$RESPONSE_TIME < 0.5" | bc -l 2>/dev/null || echo "0") )); then
  print_pass "Response time: ${RESPONSE_MS}ms"
else
  print_fail "Response time too slow: ${RESPONSE_MS}ms"
fi

# Test 9: SSL Certificate
echo "Test 9: SSL Certificate..."
if command -v openssl &> /dev/null; then
  SSL_DAYS=$(echo | openssl s_client -servername api.parts-finder.com -connect api.parts-finder.com:443 2>/dev/null | openssl x509 -noout -dates | grep notAfter | cut -d= -f2 | xargs -I {} date -d "{}" +%s)
  NOW=$(date +%s)
  DAYS_UNTIL_EXPIRY=$(( (SSL_DAYS - NOW) / 86400 ))
  if [ "$DAYS_UNTIL_EXPIRY" -gt 30 ]; then
    print_pass "SSL certificate valid for $DAYS_UNTIL_EXPIRY days"
  else
    print_warn "SSL certificate expires in $DAYS_UNTIL_EXPIRY days"
  fi
else
  print_warn "openssl not available, skipping SSL check"
fi

# Test 10: Headers Check
echo "Test 10: Security Headers..."
HEADERS=$(curl -sfI "${API_URL}/health" 2>/dev/null || echo "")
if echo "$HEADERS" | grep -q "X-Content-Type-Options"; then
  print_pass "Security headers present"
else
  print_warn "Some security headers missing"
fi

# Summary
echo ""
echo "=================================="
if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}✅ All smoke tests passed${NC}"
  echo "Launch validation: READY"
  exit 0
else
  echo -e "${RED}❌ $FAILED test(s) failed${NC}"
  echo "Launch validation: NOT READY"
  exit 1
fi
