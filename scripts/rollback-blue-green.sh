#!/bin/bash
# Blue-Green Rollback Script
# Usage: ./rollback-blue-green.sh [--to <blue|green>] [--namespace <namespace>]

set -e

# Default values
TO_ENV=""
NAMESPACE="parts-finder"

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --to)
      TO_ENV="$2"
      shift 2
      ;;
    --namespace)
      NAMESPACE="$2"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

echo "🚨 Blue-Green Rollback"
echo "======================"
echo "Timestamp: $(date)"
echo "Initiated by: $(whoami)"
echo ""

# Get current environment
CURRENT_ENV=$(kubectl get svc parts-finder-api -n $NAMESPACE -o jsonpath='{.spec.selector.environment}' 2>/dev/null || echo "unknown")
echo "Current active environment: $CURRENT_ENV"

# Determine target environment
if [ -z "$TO_ENV" ]; then
  if [ "$CURRENT_ENV" = "blue" ]; then
    TO_ENV="green"
  elif [ "$CURRENT_ENV" = "green" ]; then
    TO_ENV="blue"
  else
    echo "❌ Cannot determine current environment"
    echo "Please specify --to <blue|green>"
    exit 1
  fi
fi

if [ "$TO_ENV" != "blue" ] && [ "$TO_ENV" != "green" ]; then
  echo "Target environment must be 'blue' or 'green'"
  exit 1
fi

if [ "$CURRENT_ENV" = "$TO_ENV" ]; then
  echo "⚠️  $TO_ENV is already the active environment"
  echo "No rollback needed"
  exit 0
fi

echo "Rolling back to: $TO_ENV"
echo ""

# Confirm rollback
read -p "Are you sure you want to rollback? (yes/no): " confirm
if [ "$confirm" != "yes" ]; then
  echo "Rollback cancelled"
  exit 0
fi

# Log the rollback
echo "$(date): Rollback initiated by $(whoami) from $CURRENT_ENV to $TO_ENV" >> /var/log/parts-finder-rollbacks.log 2>/dev/null || true

# Notify team
echo ""
echo "Notifying team..."
if command -v ./scripts/notify-slack.sh &> /dev/null; then
  ./scripts/notify-slack.sh \
    --channel "#incidents" \
    --message "🚨 Rollback initiated: Switching from $CURRENT_ENV to $TO_ENV" \
    2>/dev/null || true
fi

# Switch traffic
echo ""
echo "Switching traffic to $TO_ENV..."
kubectl patch svc parts-finder-api -n $NAMESPACE \
  --type merge \
  -p "{\"spec\":{\"selector\":{\"environment\":\"$TO_ENV\"}}}"

# Wait for traffic switch
echo ""
echo "Waiting for traffic switch (30s)..."
sleep 30

# Verify rollback
echo ""
echo "Verifying rollback..."
NEW_ENV=$(kubectl get svc parts-finder-api -n $NAMESPACE -o jsonpath='{.spec.selector.environment}')

if [ "$NEW_ENV" = "$TO_ENV" ]; then
  echo "✅ Traffic successfully switched to $TO_ENV"
else
  echo "❌ Traffic switch verification failed"
  echo "  Expected: $TO_ENV"
  echo "  Got: $NEW_ENV"
  exit 1
fi

# Test health
echo ""
echo "Testing health endpoint..."
sleep 5

HEALTH_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" https://api.parts-finder.com/health 2>/dev/null || echo "000")
if [ "$HEALTH_STATUS" = "200" ]; then
  echo "✅ Health check passed"
else
  echo "⚠️  Health check returned: $HEALTH_STATUS"
  echo "  Manual verification recommended"
fi

# Update status page
if command -v ./scripts/update-status-page.sh &> /dev/null; then
  echo ""
  echo "Updating status page..."
  ./scripts/update-status-page.sh \
    --status resolved \
    --message "Service restored. We identified an issue and rolled back to the previous stable version." \
    2>/dev/null || true
fi

# Summary
echo ""
echo "======================"
echo "✅ Rollback complete!"
echo ""
echo "Summary:"
echo "  - Previous environment: $CURRENT_ENV"
echo "  - Current environment: $TO_ENV"
echo "  - Rollback time: $(date)"
echo ""
echo "Next steps:"
echo "  1. Investigate issues with $CURRENT_ENV"
echo "  2. Fix issues offline"
echo "  3. Plan re-deployment"
echo ""
