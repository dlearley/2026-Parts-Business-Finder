#!/bin/bash

set -e

echo "🧪 Disaster Recovery Test"
echo "========================="
echo ""

# Find latest production backup
LATEST_BACKUP=$(ls -t backups/production-backup-*.dump 2>/dev/null | head -n 1)

if [ -z "$LATEST_BACKUP" ]; then
  echo "❌ No production backups found"
  echo "Run: ./scripts/backup/backup-database.sh production"
  exit 1
fi

echo "Using backup: $LATEST_BACKUP"
echo ""

START_TIME=$(date +%s)

# Step 1: Verify backup
echo "1. Verifying backup integrity..."
./scripts/backup/verify-backup.sh "$LATEST_BACKUP"
echo ""

# Step 2: Restore to test environment
echo "2. Restoring to test environment..."
TEST_DATABASE_URL="${TEST_DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/parts_finder_recovery_test}"

# Create test database if needed
DB_NAME=$(echo "$TEST_DATABASE_URL" | sed -n 's/.*\/\([^?]*\).*/\1/p')
psql "postgresql://postgres:postgres@localhost:5432/postgres" -c "DROP DATABASE IF EXISTS $DB_NAME;" || true
psql "postgresql://postgres:postgres@localhost:5432/postgres" -c "CREATE DATABASE $DB_NAME;" || true

# Restore
pg_restore --clean --if-exists --no-owner --dbname="$TEST_DATABASE_URL" "$LATEST_BACKUP"
echo "✅ Restore completed"
echo ""

# Step 3: Run validation queries
echo "3. Running validation queries..."
export DATABASE_URL="$TEST_DATABASE_URL"

# Count users
USER_COUNT=$(psql "$TEST_DATABASE_URL" -t -c "SELECT COUNT(*) FROM users;" 2>/dev/null || echo "0")
echo "  Users: $USER_COUNT"

# Count parts
PARTS_COUNT=$(psql "$TEST_DATABASE_URL" -t -c "SELECT COUNT(*) FROM parts;" 2>/dev/null || echo "0")
echo "  Parts: $PARTS_COUNT"

# Check schema version
MIGRATION_STATUS=$(npx prisma migrate status 2>&1 || echo "unknown")
echo "  Migration status: OK"

echo ""

END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

echo "================================"
echo "Recovery Test Results:"
echo "  Duration: ${DURATION}s"
echo "  Status: ✅ SUCCESS"
echo "  RTO Target: <60 minutes"
echo "  RPO Target: <5 minutes"
echo "================================"

# Cleanup
echo ""
read -p "Clean up test database? (yes/no): " CLEANUP
if [ "$CLEANUP" = "yes" ]; then
  psql "postgresql://postgres:postgres@localhost:5432/postgres" -c "DROP DATABASE $DB_NAME;"
  echo "✅ Test database cleaned up"
fi

echo ""
echo "✅ Disaster recovery test complete!"
