#!/bin/bash

set -e

ENVIRONMENT=${1:-production}

echo "🏥 Health Checks"
echo "==============="
echo "Environment: $ENVIRONMENT"

BASE_URL=${BASE_URL:-}

if [ -z "$BASE_URL" ]; then
  if [ "$ENVIRONMENT" = "production" ]; then
    BASE_URL="https://parts-finder.example.com"
  else
    BASE_URL="https://${ENVIRONMENT}.parts-finder.example.com"
  fi
fi

echo "🔗 URL: $BASE_URL"

echo "⏳ Waiting for /api/health to return 200..."

for i in {1..30}; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/health" || echo "000")
  if [ "$code" = "200" ]; then
    echo "✅ Health check passed"
    exit 0
  fi

  echo "  Attempt $i/30: HTTP $code"
  sleep 10
done

echo "❌ Health check failed after 5 minutes"
exit 1
