#!/bin/bash

set -e

ENVIRONMENT=${1:-dev}

echo "💾 Database Backup Tool"
echo "======================"
echo "Environment: $ENVIRONMENT"
echo ""

# Configuration
BACKUP_DIR="./backups"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)

mkdir -p "$BACKUP_DIR"

# Load database URL based on environment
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
    echo "Usage: $0 <dev|staging|production>"
    exit 1
    ;;
esac

if [ -z "$DATABASE_URL" ]; then
  echo "❌ DATABASE_URL not set for environment: $ENVIRONMENT"
  exit 1
fi

# Parse connection details
DB_HOST=$(echo $DATABASE_URL | sed -n 's/.*@\([^:]*\).*/\1/p')
DB_PORT=$(echo $DATABASE_URL | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
DB_NAME=$(echo $DATABASE_URL | sed -n 's/.*\/\([^?]*\).*/\1/p')
DB_USER=$(echo $DATABASE_URL | sed -n 's/.*\/\/\([^:]*\).*/\1/p')

BACKUP_FILE="$BACKUP_DIR/${ENVIRONMENT}-backup-$TIMESTAMP.dump"

echo "📦 Creating backup: $BACKUP_FILE"
echo "Database: $DB_NAME"
echo "Host: $DB_HOST:$DB_PORT"
echo ""

# Create backup
pg_dump "$DATABASE_URL" \
  --format=custom \
  --compress=9 \
  --file="$BACKUP_FILE"

echo "✅ Backup created successfully"

# Verify backup
echo "🔍 Verifying backup integrity..."
pg_restore --list "$BACKUP_FILE" > /dev/null

echo "✅ Backup verification passed"

echo ""
echo "Backup location: $BACKUP_FILE"
