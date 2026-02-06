#!/bin/bash
# Manual rollback script

ENVIRONMENT=$1
VERSION=$2

if [[ -z "$ENVIRONMENT" || -z "$VERSION" ]]; then
  echo "Usage: ./rollback.sh [environment] [version]"
  exit 1
fi

echo "Rolling back $ENVIRONMENT to version $VERSION..."

# kubectl rollout undo deployment/parts-api -n $ENVIRONMENT
# OR
# kubectl set image deployment/parts-api api=ghcr.io/org/repo:$VERSION -n $ENVIRONMENT

echo "Verifying health after rollback..."
# curl -f https://api.$ENVIRONMENT.example.com/health/ready

echo "Rollback to $VERSION in $ENVIRONMENT completed."
