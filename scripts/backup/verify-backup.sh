#!/bin/bash

set -e

BACKUP_FILE=${1:-}

echo "🔍 Backup Verification Tool"
echo "==========================="

if [ -z "$BACKUP_FILE" ]; then
  echo "❌ Error: Backup file required"
  echo "Usage: $0 <backup-file>"
  echo ""
  echo "Available backups:"
  ls -lh backups/*.dump 2>/dev/null || echo "No backups found"
  exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
  echo "❌ Error: Backup file not found: $BACKUP_FILE"
  exit 1
fi

echo "Backup file: $BACKUP_FILE"
echo ""

# Check file size
FILE_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "📦 File size: $FILE_SIZE"

# Verify integrity
echo "🔍 Verifying backup integrity..."
if pg_restore --list "$BACKUP_FILE" > /tmp/backup-contents.txt 2>&1; then
  echo "✅ Backup is valid"
else
  echo "❌ Backup appears to be corrupted"
  exit 1
fi

# Display contents summary
TABLE_COUNT=$(grep -c "TABLE DATA" /tmp/backup-contents.txt || echo "0")
echo "📊 Tables in backup: $TABLE_COUNT"

echo ""
echo "✅ Backup verification passed"
rm -f /tmp/backup-contents.txt
