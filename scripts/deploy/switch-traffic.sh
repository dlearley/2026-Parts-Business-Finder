#!/bin/bash

set -e

echo "🔀 Traffic Switching Tool"
echo "========================"

LISTENER_ARN="${ALB_LISTENER_ARN:-}"

if [ -z "$LISTENER_ARN" ]; then
  echo "❌ Error: ALB_LISTENER_ARN environment variable required"
  exit 1
fi

BLUE_TG_ARN="${TARGET_GROUP_BLUE_ARN:-}"
GREEN_TG_ARN="${TARGET_GROUP_GREEN_ARN:-}"

if [ -z "$BLUE_TG_ARN" ] || [ -z "$GREEN_TG_ARN" ]; then
  echo "❌ Error: TARGET_GROUP_BLUE_ARN and TARGET_GROUP_GREEN_ARN required"
  exit 1
fi

CURRENT_TG=$(aws elbv2 describe-listeners --listener-arns "$LISTENER_ARN" --query 'Listeners[0].DefaultActions[0].TargetGroupArn' --output text)

if [ "$CURRENT_TG" = "$BLUE_TG_ARN" ]; then
  NEW_TG="$GREEN_TG_ARN"
  FROM="blue"
  TO="green"
else
  NEW_TG="$BLUE_TG_ARN"
  FROM="green"
  TO="blue"
fi

echo "Current traffic: $FROM"
echo "Switching to: $TO"
echo ""

read -p "Confirm traffic switch (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
  echo "❌ Cancelled"
  exit 1
fi

aws elbv2 modify-listener \
  --listener-arn "$LISTENER_ARN" \
  --default-actions Type=forward,TargetGroupArn="$NEW_TG"

echo "✅ Traffic switched to $TO environment"
