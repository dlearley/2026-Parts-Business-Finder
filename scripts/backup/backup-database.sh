#!/bin/bash

set -e

ENVIRONMENT=${1:-production}

echo "💾 Database Backup (Operational)"
echo "==============================="
echo "Environment: $ENVIRONMENT"
echo ""

./scripts/database/backup.sh "$ENVIRONMENT"

# Optional: upload backups to S3
if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  LATEST_BACKUP=$(ls -t backups/${ENVIRONMENT}-backup-*.dump | head -n 1)
  if [ -n "$LATEST_BACKUP" ]; then
    echo ""
    echo "☁️  Uploading backup to S3..."
    aws s3 cp "$LATEST_BACKUP" "s3://${BACKUP_S3_BUCKET}/db-backups/$(basename "$LATEST_BACKUP")" --sse AES256
    echo "✅ Upload complete"
  fi
fi
