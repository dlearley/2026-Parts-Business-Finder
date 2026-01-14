#!/bin/bash

set -e

echo "🇪🇺 GDPR Compliance Check (Best-Effort)"
echo "======================================"
echo ""

WARN=0
FAIL=0

pass() { echo "✅ $1"; }
warn() { echo "⚠️  $1"; WARN=$((WARN + 1)); }
fail() { echo "❌ $1"; FAIL=$((FAIL + 1)); }

# Data minimization and retention policy (documentation-level)
if [ -f docs/MAINTENANCE.md ] && [ -f docs/OPERATIONS.md ]; then
  pass "Operations and maintenance documentation present"
else
  warn "Missing operations/maintenance documentation"
fi

# Ensure env template does not contain real secrets
if grep -q "CHANGE_ME" .env.example 2>/dev/null; then
  pass "Env example uses placeholders"
else
  warn "Env example should prefer placeholders for secrets"
fi

# Ensure no .env committed
if [ -f .env ]; then
  fail ".env file present in repository root"
else
  pass "No .env committed"
fi

# Verify encryption-at-rest for DB is configured in IaC
if grep -q "storage_encrypted\s*=\s*true" infrastructure/main.tf 2>/dev/null; then
  pass "RDS encryption-at-rest enabled in Terraform"
else
  warn "RDS encryption-at-rest not detected"
fi

# Verify backup retention configured
if grep -q "backup_retention_period" infrastructure/main.tf 2>/dev/null; then
  pass "RDS backup retention configured"
else
  warn "RDS backup retention not detected"
fi

echo ""
echo "Summary:"
echo "  ❌ Failures: $FAIL"
echo "  ⚠️  Warnings: $WARN"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi

exit 0
