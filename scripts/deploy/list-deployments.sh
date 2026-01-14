#!/bin/bash

echo "📋 Recent Deployments"
echo "===================="
echo ""

if [ ! -d "deployments" ]; then
  echo "No deployment records found"
  exit 0
fi

echo "Recent production deployments:"
echo ""

for file in $(ls -t deployments/production-deploy-*.json 2>/dev/null | head -n 10); do
  if [ -f "$file" ]; then
    VERSION=$(jq -r '.version' "$file" 2>/dev/null || echo "unknown")
    TIMESTAMP=$(jq -r '.timestamp' "$file" 2>/dev/null || echo "unknown")
    ENV=$(jq -r '.new_environment // .previous_environment' "$file" 2>/dev/null || echo "unknown")
    echo "$(basename $file .json) - Version: $VERSION - Environment: $ENV"
  fi
done
