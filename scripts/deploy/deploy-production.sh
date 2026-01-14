#!/bin/bash

set -e

echo "🚀 Deploying to Production Environment (Blue-Green)"
echo "================================================="

VERSION=$1

if [ -z "$VERSION" ]; then
  echo "❌ Error: Version argument required"
  echo "Usage: $0 <version>"
  exit 1
fi

# Configuration
ENVIRONMENT="production"
CLUSTER_NAME="parts-finder-cluster-production"
BLUE_SERVICE="parts-finder-service-blue-production"
GREEN_SERVICE="parts-finder-service-green-production"
LISTENER_ARN="${ALB_LISTENER_ARN:-}"

IMAGE="${CONTAINER_IMAGE:-ghcr.io/your-org/parts-finder:$VERSION}"

if [ -z "$LISTENER_ARN" ]; then
  echo "❌ Error: ALB_LISTENER_ARN environment variable required"
  exit 1
fi

echo "📦 Deploying version: $VERSION"
echo "🐳 Container image: $IMAGE"
echo "🔧 Cluster: $CLUSTER_NAME"
echo ""

# Determine active target group
echo "🔍 Determining active environment..."
CURRENT_TG_ARN=$(aws elbv2 describe-listeners --listener-arns "$LISTENER_ARN" --query 'Listeners[0].DefaultActions[0].TargetGroupArn' --output text)

BLUE_TG_ARN=$(aws elbv2 describe-target-groups --names "parts-finder-tg-blue-production" --query 'TargetGroups[0].TargetGroupArn' --output text)
GREEN_TG_ARN=$(aws elbv2 describe-target-groups --names "parts-finder-tg-green-production" --query 'TargetGroups[0].TargetGroupArn' --output text)

if [ "$CURRENT_TG_ARN" = "$BLUE_TG_ARN" ]; then
  ACTIVE="blue"
  INACTIVE="green"
  ACTIVE_SERVICE="$BLUE_SERVICE"
  INACTIVE_SERVICE="$GREEN_SERVICE"
  INACTIVE_TG="$GREEN_TG_ARN"
  ACTIVE_TG="$BLUE_TG_ARN"
else
  ACTIVE="green"
  INACTIVE="blue"
  ACTIVE_SERVICE="$GREEN_SERVICE"
  INACTIVE_SERVICE="$BLUE_SERVICE"
  INACTIVE_TG="$BLUE_TG_ARN"
  ACTIVE_TG="$GREEN_TG_ARN"
fi

echo "✅ Active environment: $ACTIVE"
echo "🔄 Deploying to inactive environment: $INACTIVE"
echo ""

# Create backup record
echo "💾 Recording current deployment state..."
mkdir -p ./deployments
STATE_FILE="./deployments/production-deploy-$(date +%Y%m%d-%H%M%S).json"

cat > "$STATE_FILE" <<EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "version": "$VERSION",
  "previous_target_group": "$ACTIVE_TG",
  "new_target_group": "$INACTIVE_TG",
  "previous_environment": "$ACTIVE",
  "new_environment": "$INACTIVE",
  "container_image": "$IMAGE"
}
EOF

echo "📝 State saved to: $STATE_FILE"

# Update task definition with new image
echo "📝 Registering new task definition..."
CURRENT_TASK_DEF=$(aws ecs describe-services --cluster $CLUSTER_NAME --services $INACTIVE_SERVICE --query 'services[0].taskDefinition' --output text)
TASK_DEFINITION=$(aws ecs describe-task-definition --task-definition "$CURRENT_TASK_DEF" --query 'taskDefinition' --output json)

NEW_TASK_DEF=$(echo $TASK_DEFINITION | jq --arg IMAGE "$IMAGE" \
  '.containerDefinitions[0].image = $IMAGE | 
   del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities, .registeredAt, .registeredBy)')

NEW_TASK_ARN=$(aws ecs register-task-definition --cli-input-json "$NEW_TASK_DEF" --query 'taskDefinition.taskDefinitionArn' --output text)
echo "✅ New task definition: $NEW_TASK_ARN"

# Deploy to inactive environment
echo "🔄 Updating $INACTIVE service..."
aws ecs update-service \
  --cluster $CLUSTER_NAME \
  --service $INACTIVE_SERVICE \
  --task-definition $NEW_TASK_ARN \
  --desired-count 3 \
  --force-new-deployment \
  --output text > /dev/null

echo "⏳ Waiting for inactive service to stabilize..."
aws ecs wait services-stable \
  --cluster $CLUSTER_NAME \
  --services $INACTIVE_SERVICE

# Health check inactive environment
echo "🏥 Checking health of $INACTIVE environment..."
HEALTHY_TARGETS=$(aws elbv2 describe-target-health --target-group-arn "$INACTIVE_TG" --query 'TargetHealthDescriptions[?TargetHealth.State==`healthy`]' --output json | jq length)

if [ "$HEALTHY_TARGETS" -lt 1 ]; then
  echo "❌ Error: No healthy targets in $INACTIVE environment"
  echo "🔄 Rolling back deployment..."
  aws ecs update-service --cluster $CLUSTER_NAME --service $INACTIVE_SERVICE --desired-count 0
  exit 1
fi

echo "✅ $INACTIVE environment is healthy ($HEALTHY_TARGETS healthy targets)"

# Switch traffic
echo "🔀 Switching traffic to $INACTIVE environment..."
aws elbv2 modify-listener \
  --listener-arn "$LISTENER_ARN" \
  --default-actions Type=forward,TargetGroupArn="$INACTIVE_TG" \
  --output text > /dev/null

echo "✅ Traffic switched to $INACTIVE environment"

# Monitor for 5 minutes
echo "📊 Monitoring deployment for 5 minutes..."
for i in {1..5}; do
  echo "  Minute $i/5: Checking health..."
  HEALTHY_TARGETS=$(aws elbv2 describe-target-health --target-group-arn "$INACTIVE_TG" --query 'TargetHealthDescriptions[?TargetHealth.State==`healthy`]' --output json | jq length)
  
  if [ "$HEALTHY_TARGETS" -lt 1 ]; then
    echo "❌ Error: Health check failed during monitoring"
    echo "🔄 Rolling back traffic switch..."
    aws elbv2 modify-listener --listener-arn "$LISTENER_ARN" --default-actions Type=forward,TargetGroupArn="$ACTIVE_TG"
    aws ecs update-service --cluster $CLUSTER_NAME --service $INACTIVE_SERVICE --desired-count 0
    exit 1
  fi
  
  sleep 60
done

echo "✅ Deployment successful!"

# Scale down old environment
echo "📉 Scaling down old environment ($ACTIVE)..."
aws ecs update-service \
  --cluster $CLUSTER_NAME \
  --service $ACTIVE_SERVICE \
  --desired-count 0 \
  --output text > /dev/null

echo ""
echo "🎉 Production deployment complete!"
echo "✅ Active environment: $INACTIVE"
echo "🔗 URL: https://parts-finder.example.com"
echo "📝 Deployment record: $STATE_FILE"
