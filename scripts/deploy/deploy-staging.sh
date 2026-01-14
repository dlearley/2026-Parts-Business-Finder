#!/bin/bash

set -e

echo "🚀 Deploying to Staging Environment"
echo "===================================="

# Variables
VERSION=$1
ENVIRONMENT="staging"
CLUSTER_NAME="parts-finder-cluster-staging"
SERVICE_NAME="parts-finder-service-blue-staging"

if [ -z "$VERSION" ]; then
  echo "❌ Error: Version argument required"
  echo "Usage: $0 <version>"
  exit 1
fi

echo "📦 Deploying version: $VERSION"
echo "🌍 Environment: $ENVIRONMENT"
echo "🔧 Cluster: $CLUSTER_NAME"
echo ""

# Update task definition with new image
echo "📝 Updating task definition..."
TASK_DEFINITION=$(aws ecs describe-task-definition --task-definition parts-finder-task-staging --query 'taskDefinition' --output json)

IMAGE="${CONTAINER_IMAGE:-ghcr.io/your-org/parts-finder:$VERSION}"

NEW_TASK_DEF=$(echo $TASK_DEFINITION | jq --arg IMAGE "$IMAGE" \
  '.containerDefinitions[0].image = $IMAGE | 
   del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities, .registeredAt, .registeredBy)')

NEW_TASK_ARN=$(aws ecs register-task-definition --cli-input-json "$NEW_TASK_DEF" --query 'taskDefinition.taskDefinitionArn' --output text)
echo "✅ New task definition registered: $NEW_TASK_ARN"

# Update ECS service
echo "🔄 Updating ECS service..."
aws ecs update-service \
  --cluster $CLUSTER_NAME \
  --service $SERVICE_NAME \
  --task-definition $NEW_TASK_ARN \
  --force-new-deployment \
  --output text > /dev/null

echo "⏳ Waiting for service to stabilize..."
aws ecs wait services-stable \
  --cluster $CLUSTER_NAME \
  --services $SERVICE_NAME

echo ""
echo "✅ Deployment to staging complete!"
echo "🔗 URL: https://staging.parts-finder.example.com"
echo ""
echo "Next steps:"
echo "  1. Run smoke tests: ./scripts/deploy/smoke-tests.sh staging"
echo "  2. Verify deployment: ./scripts/deploy/post-deploy-checks.sh staging"
