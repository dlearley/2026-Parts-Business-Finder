#!/bin/bash

set -e

VERSION=${1:-}

if [ -z "$VERSION" ]; then
  echo "❌ Error: Version required"
  echo "Usage: $0 <version-id>"
  exit 1
fi

echo "🔄 Rolling back to version: $VERSION"

CLUSTER_NAME="parts-finder-cluster-production"
BLUE_SERVICE="parts-finder-service-blue-production"
GREEN_SERVICE="parts-finder-service-green-production"
LISTENER_ARN="${ALB_LISTENER_ARN:-}"

if [ -z "$LISTENER_ARN" ]; then
  echo "❌ Error: ALB_LISTENER_ARN environment variable required"
  exit 1
fi

IMAGE="${CONTAINER_IMAGE:-ghcr.io/your-org/parts-finder:$VERSION}"

echo "🐳 Rolling back to image: $IMAGE"

# Determine active environment
CURRENT_TG_ARN=$(aws elbv2 describe-listeners --listener-arns "$LISTENER_ARN" --query 'Listeners[0].DefaultActions[0].TargetGroupArn' --output text)
BLUE_TG_ARN=$(aws elbv2 describe-target-groups --names "parts-finder-tg-blue-production" --query 'TargetGroups[0].TargetGroupArn' --output text)

if [ "$CURRENT_TG_ARN" = "$BLUE_TG_ARN" ]; then
  ACTIVE_SERVICE="$BLUE_SERVICE"
else
  ACTIVE_SERVICE="$GREEN_SERVICE"
fi

echo "🔄 Updating active service: $ACTIVE_SERVICE"

# Register new task definition
CURRENT_TASK_DEF=$(aws ecs describe-services --cluster $CLUSTER_NAME --services $ACTIVE_SERVICE --query 'services[0].taskDefinition' --output text)
TASK_DEFINITION=$(aws ecs describe-task-definition --task-definition "$CURRENT_TASK_DEF" --query 'taskDefinition' --output json)

NEW_TASK_DEF=$(echo $TASK_DEFINITION | jq --arg IMAGE "$IMAGE" \
  '.containerDefinitions[0].image = $IMAGE | 
   del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities, .registeredAt, .registeredBy)')

NEW_TASK_ARN=$(aws ecs register-task-definition --cli-input-json "$NEW_TASK_DEF" --query 'taskDefinition.taskDefinitionArn' --output text)

# Update service
aws ecs update-service \
  --cluster $CLUSTER_NAME \
  --service $ACTIVE_SERVICE \
  --task-definition $NEW_TASK_ARN \
  --force-new-deployment \
  --output text > /dev/null

echo "⏳ Waiting for rollback deployment to stabilize..."
aws ecs wait services-stable --cluster $CLUSTER_NAME --services $ACTIVE_SERVICE

echo "✅ Rollback deployment completed"
