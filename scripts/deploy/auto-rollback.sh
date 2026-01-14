#!/bin/bash

set -e

echo "🔄 Automated Rollback Initiated"
echo "=============================="

# Configuration
CLUSTER_NAME="parts-finder-cluster-production"
BLUE_SERVICE="parts-finder-service-blue-production"
GREEN_SERVICE="parts-finder-service-green-production"
LISTENER_ARN="${ALB_LISTENER_ARN:-}"

if [ -z "$LISTENER_ARN" ]; then
  echo "❌ Error: ALB_LISTENER_ARN environment variable required"
  exit 1
fi

# Find the last deployment state
LAST_STATE=$(ls -t deployments/production-deploy-*.json 2>/dev/null | head -n 1)

if [ -z "$LAST_STATE" ]; then
  echo "❌ Error: No deployment state found"
  exit 1
fi

echo "📂 Loading deployment state: $LAST_STATE"

# Parse deployment state
PREVIOUS_TG=$(jq -r '.previous_target_group' "$LAST_STATE")
PREVIOUS_ENV=$(jq -r '.previous_environment' "$LAST_STATE")
NEW_ENV=$(jq -r '.new_environment' "$LAST_STATE")

echo "📊 Current (failing) environment: $NEW_ENV"
echo "🔄 Rolling back to: $PREVIOUS_ENV"

# Switch traffic back
echo "🔀 Switching traffic back to $PREVIOUS_ENV environment..."
aws elbv2 modify-listener \
  --listener-arn "$LISTENER_ARN" \
  --default-actions Type=forward,TargetGroupArn="$PREVIOUS_TG" \
  --output text > /dev/null

echo "✅ Traffic switched back to $PREVIOUS_ENV"

# Scale up previous environment if needed
if [ "$PREVIOUS_ENV" = "blue" ]; then
  PREV_SERVICE="$BLUE_SERVICE"
  FAILED_SERVICE="$GREEN_SERVICE"
else
  PREV_SERVICE="$GREEN_SERVICE"
  FAILED_SERVICE="$BLUE_SERVICE"
fi

PREV_COUNT=$(aws ecs describe-services --cluster $CLUSTER_NAME --services $PREV_SERVICE --query 'services[0].desiredCount' --output text)

if [ "$PREV_COUNT" -lt 3 ]; then
  echo "📈 Scaling up $PREVIOUS_ENV environment to 3 tasks..."
  aws ecs update-service \
    --cluster $CLUSTER_NAME \
    --service $PREV_SERVICE \
    --desired-count 3 \
    --output text > /dev/null
  
  echo "⏳ Waiting for service to stabilize..."
  aws ecs wait services-stable \
    --cluster $CLUSTER_NAME \
    --services $PREV_SERVICE
fi

# Scale down failed environment
echo "📉 Scaling down failed $NEW_ENV environment..."
aws ecs update-service \
  --cluster $CLUSTER_NAME \
  --service $FAILED_SERVICE \
  --desired-count 0 \
  --output text > /dev/null

# Record rollback
ROLLBACK_FILE="./deployments/rollback-$(date +%Y%m%d-%H%M%S).json"
cat > "$ROLLBACK_FILE" <<EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "action": "rollback",
  "from_environment": "$NEW_ENV",
  "to_environment": "$PREVIOUS_ENV",
  "reason": "automated_rollback",
  "original_deployment": "$LAST_STATE"
}
EOF

echo ""
echo "✅ Rollback complete!"
echo "📝 Rollback record: $ROLLBACK_FILE"
echo "⚠️  Investigation required - review logs and metrics"
echo ""
echo "Next steps:"
echo "  1. Review deployment logs"
echo "  2. Check error monitoring (Sentry/CloudWatch)"
echo "  3. Analyze metrics for root cause"
echo "  4. Create incident report"
