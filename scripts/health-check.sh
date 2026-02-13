#!/bin/bash
# Health Check Script for Parts-Finder Platform
# Usage: ./health-check.sh [--environment production|staging]

set -e

ENVIRONMENT="${1:-production}"
API_URL="https://api.parts-finder.com"
FAILED=0

echo "🔍 Health Check - $ENVIRONMENT"
echo "=============================="
echo "Timestamp: $(date)"
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print status
print_status() {
  if [ $1 -eq 0 ]; then
    echo -e "${GREEN}✅ $2${NC}"
  else
    echo -e "${RED}❌ $2${NC}"
    FAILED=1
  fi
}

# Test 1: API Health Endpoint
echo "1. API Health Check..."
HEALTH_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}/health" 2>/dev/null || echo "000")
if [ "$HEALTH_STATUS" = "200" ]; then
  print_status 0 "API health endpoint responding (200)"
else
  print_status 1 "API health endpoint failed ($HEALTH_STATUS)"
fi

# Test 2: API Version Endpoint
echo "2. API Version Check..."
VERSION=$(curl -sf "${API_URL}/version" 2>/dev/null | jq -r '.version // "unknown"')
if [ "$VERSION" != "unknown" ] && [ -n "$VERSION" ]; then
  print_status 0 "API version: $VERSION"
else
  print_status 1 "Could not retrieve API version"
fi

# Test 3: Kubernetes Pods
echo "3. Kubernetes Pod Status..."
if command -v kubectl &> /dev/null; then
  NOT_RUNNING=$(kubectl get pods -n parts-finder --field-selector=status.phase!=Running --no-headers 2>/dev/null | wc -l)
  if [ "$NOT_RUNNING" -eq 0 ]; then
    print_status 0 "All pods running"
  else
    print_status 1 "$NOT_RUNNING pods not running"
    kubectl get pods -n parts-finder --field-selector=status.phase!=Running 2>/dev/null || true
  fi
else
  echo -e "${YELLOW}⚠️ kubectl not available, skipping pod check${NC}"
fi

# Test 4: Service Endpoints
echo "4. Service Endpoints..."
for endpoint in "/health" "/version" "/docs"; do
  STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "${API_URL}${endpoint}" 2>/dev/null || echo "000")
  if [ "$STATUS" = "200" ]; then
    echo "   $endpoint: OK (200)"
  else
    echo "   $endpoint: FAIL ($STATUS)"
  fi
done

# Test 5: Database Connectivity (if kubectl available)
echo "5. Database Connectivity..."
if command -v kubectl &> /dev/null; then
  DB_STATUS=$(kubectl exec -n parts-finder deployment/parts-finder-api -- \
    node -e "require('./db').query('SELECT 1').then(() => console.log('OK')).catch(() => console.log('FAIL'))" 2>/dev/null || echo "FAIL")
  if [ "$DB_STATUS" = "OK" ]; then
    print_status 0 "Database connection successful"
  else
    print_status 1 "Database connection failed"
  fi
else
  echo -e "${YELLOW}⚠️ kubectl not available, skipping DB check${NC}"
fi

# Test 6: Error Rate (if Prometheus available)
echo "6. Recent Error Rate..."
if command -v curl &> /dev/null; then
  ERROR_RATE=$(curl -s "https://prometheus/api/v1/query?query=rate(http_requests_total{status=~'5..'}[5m])" 2>/dev/null | jq -r '.data.result[0].value[1] // "0"')
  if [ -n "$ERROR_RATE" ] && [ "$ERROR_RATE" != "null" ]; then
    ERROR_PCT=$(echo "$ERROR_RATE * 100" | bc -l 2>/dev/null || echo "0")
    if (( $(echo "$ERROR_RATE < 0.001" | bc -l 2>/dev/null || echo "1") )); then
      print_status 0 "Error rate: ${ERROR_PCT}%"
    else
      print_status 1 "Error rate: ${ERROR_PCT}% (above threshold)"
    fi
  else
    echo -e "${YELLOW}⚠️ Could not retrieve error rate${NC}"
  fi
else
  echo -e "${YELLOW}⚠️ curl not available${NC}"
fi

# Summary
echo ""
echo "=============================="
if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}✅ All health checks passed${NC}"
  exit 0
else
  echo -e "${RED}❌ $FAILED check(s) failed${NC}"
  exit 1
fi
