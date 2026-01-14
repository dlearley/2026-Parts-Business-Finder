#!/bin/bash

set -e

ENVIRONMENT=${1:-dev}
DRY_RUN=${2:-}

echo "📊 Database Migration Tool"
echo "=========================="
echo "Environment: $ENVIRONMENT"
echo ""

# Load environment-specific configuration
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
    echo "Usage: $0 <dev|staging|production> [--dry-run]"
    exit 1
    ;;
esac

if [ -z "$DATABASE_URL" ]; then
  echo "❌ DATABASE_URL not set for environment: $ENVIRONMENT"
  exit 1
fi

export DATABASE_URL

# Create backup before migration (production only)
if [ "$ENVIRONMENT" = "production" ] && [ "$DRY_RUN" != "--dry-run" ]; then
  echo "💾 Creating pre-migration backup..."
  ./scripts/backup/backup-database.sh production
fi

# Check migration status
echo "📋 Current migration status:"
npx prisma migrate status

if [ "$DRY_RUN" = "--dry-run" ]; then
  echo ""
  echo "🔍 Dry run mode - no changes will be made"
  echo "📝 Pending migrations:"
  npx prisma migrate status | grep "pending" || echo "No pending migrations"
  exit 0
fi

# Confirm for production
if [ "$ENVIRONMENT" = "production" ]; then
  echo ""
  read -p "⚠️  Confirm migration on PRODUCTION (yes/no): " CONFIRM
  if [ "$CONFIRM" != "yes" ]; then
    echo "❌ Cancelled"
    exit 1
  fi
fi

# Run migrations
echo ""
echo "🚀 Running migrations..."
npx prisma migrate deploy

echo ""
echo "✅ Migrations completed successfully"

# Verify database schema
echo ""
echo "🔍 Verifying database schema..."
npx prisma validate

echo ""
echo "✅ Database migration complete!"
