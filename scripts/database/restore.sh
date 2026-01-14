#!/bin/bash

set -e

BACKUP_FILE=${1:-}
ENVIRONMENT=${2:-dev}

echo "🔄 Database Restore Tool"
echo "======================="

if [ -z "$BACKUP_FILE" ]; then
  echo "❌ Error: Backup file required"
  echo "Usage: $0 <backup-file> [environment]"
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
echo "Environment: $ENVIRONMENT"
echo ""

# Load database URL
case "$ENVIRONMENT" in
  dev)
    DATABASE_URL="${DEV_DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/parts_finder_dev}"
    ;;
  staging)
    DATABASE_URL="${STAGING_DATABASE_URL:-}"
    ;;
  production)
    DATABASE_URL="${PROD_DATABASE_URL:-}"
    ;;
  *)
    echo "❌ Invalid environment: $ENVIRONMENT"
    exit 1
    ;;
esac

if [ -z "$DATABASE_URL" ]; then
  echo "❌ DATABASE_URL not set for environment: $ENVIRONMENT"
  exit 1
fi

# Confirm restore
echo "⚠️  WARNING: This will OVERWRITE the current database!"
read -p "Confirm restore to $ENVIRONMENT (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
  echo "❌ Cancelled"
  exit 1
fi

# Create backup of current state before restore
echo ""
echo "💾 Creating pre-restore backup..."
./scripts/database/backup.sh "$ENVIRONMENT"

# Restore database
echo ""
echo "🔄 Restoring database from backup..."
pg_restore \
  --clean \
  --if-exists \
  --no-owner \
  --dbname="$DATABASE_URL" \
  "$BACKUP_FILE"

echo ""
echo "✅ Database restored successfully"

# Run migrations to ensure schema is up-to-date
echo ""
echo "🔄 Applying any pending migrations..."
export DATABASE_URL
npx prisma migrate deploy

echo ""
echo "✅ Restore complete!"
