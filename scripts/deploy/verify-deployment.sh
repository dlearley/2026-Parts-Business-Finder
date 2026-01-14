#!/bin/bash

set -e

ENVIRONMENT=${1:-production}

echo "🔍 Deployment Verification"
echo "========================="
echo "Environment: $ENVIRONMENT"
echo ""

./scripts/deploy/health-checks.sh "$ENVIRONMENT"
./scripts/deploy/smoke-tests.sh "$ENVIRONMENT"

echo "✅ Deployment verification complete"
