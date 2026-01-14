#!/bin/bash

set -e

BACKUP_FILE=${1:-}
TARGET_ENV=${2:-staging}

echo "🔄 Restore Database (Operational)"
echo "================================"

if [ -z "$BACKUP_FILE" ]; then
  echo "❌ Error: Backup file required"
  echo "Usage: $0 <backup-file> [target-environment]"
  exit 1
fi

./scripts/database/restore.sh "$BACKUP_FILE" "$TARGET_ENV"
