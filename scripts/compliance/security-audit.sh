#!/bin/bash

set -e

echo "🛡️  Security Audit"
echo "==============="
echo ""

FAILED=0

check() {
  local name="$1"
  shift
  echo -n "$name... "
  if "$@" > /dev/null 2>&1; then
    echo "✅"
  else
    echo "❌"
    FAILED=$((FAILED + 1))
  fi
}

# Basic repository checks
check "No .env committed" test ! -f .env
check "Env template exists" test -f .env.example
check "Gitignore exists" test -f .gitignore

# Terraform checks
if [ -d infrastructure ]; then
  if command -v terraform > /dev/null 2>&1; then
    check "Terraform formatting" bash -lc "cd infrastructure && terraform fmt -check -recursive"
  else
    echo "⚠️  terraform not installed - skipping terraform validation"
  fi
else
  echo "⚠️  infrastructure directory missing"
fi

# Script permissions
check "Deploy scripts are executable" test -x scripts/deploy/deploy-production.sh
check "Backup scripts are executable" test -x scripts/backup/backup-database.sh

# Secret scanning (best-effort)
if command -v gitleaks > /dev/null 2>&1; then
  check "Gitleaks scan" gitleaks detect --no-git --source .
else
  echo "⚠️  gitleaks not installed - skipping"
fi

echo ""
if [ "$FAILED" -gt 0 ]; then
  echo "❌ Security audit failed ($FAILED failures)"
  exit 1
fi

echo "✅ Security audit passed"
