#!/bin/bash

set -e

echo "🔄 Manual Rollback Tool"
echo "======================"

action=${1:-}
version=${2:-}

case "$action" in
  list)
    ./scripts/deploy/list-deployments.sh
    ;;
  rollback)
    if [ -z "$version" ]; then
      echo "❌ Error: Version required for rollback"
      echo "Usage: $0 rollback <version-id>"
      exit 1
    fi
    ./scripts/deploy/rollback.sh "$version"
    ./scripts/deploy/verify-deployment.sh production
    ./scripts/deploy/notify-rollback.sh "$version"
    ;;
  *)
    echo "Usage:"
    echo "  $0 list                    - List recent deployments"
    echo "  $0 rollback <version-id>   - Rollback to specific version"
    exit 1
    ;;
esac
