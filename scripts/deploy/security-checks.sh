#!/bin/bash

set -e

echo "🔒 Pre-Deployment Security Checks"
echo "================================"

echo "Running security verification checklist..."
echo ""

FAILED=0
WARNINGS=0

fail() {
  echo "❌ FAIL: $1"
  FAILED=$((FAILED + 1))
}

warn() {
  echo "⚠️  WARN: $1"
  WARNINGS=$((WARNINGS + 1))
}

pass() {
  echo "✅ PASS: $1"
}

# 1. Check for hardcoded secrets
echo "🔍 Checking for hardcoded secrets..."
if grep -R --line-number -E "(AKIA[0-9A-Z]{16}|BEGIN RSA PRIVATE KEY|BEGIN PRIVATE KEY|xox[baprs]-[0-9a-zA-Z-]{10,48}|ghp_[0-9A-Za-z]{36})" . \
  --exclude-dir node_modules \
  --exclude-dir .git \
  --exclude \*.lock \
  --exclude .env.example \
  > /dev/null 2>&1; then
  fail "Potential secrets found in codebase"
else
  pass "No obvious hardcoded secrets detected"
fi

# 2. Dependency vulnerability scan
echo "📦 Checking dependencies..."
if [ -f package.json ]; then
  if npm audit --audit-level=critical > /dev/null 2>&1; then
    pass "No critical dependency vulnerabilities"
  else
    warn "Dependency vulnerabilities found - review npm audit output"
  fi
else
  warn "No package.json found - skipping npm audit"
fi

# 3. Container image scan (if Trivy available)
echo "🐳 Container image scan..."
if command -v trivy > /dev/null 2>&1; then
  IMAGE=${CONTAINER_IMAGE:-}
  if [ -z "$IMAGE" ]; then
    warn "CONTAINER_IMAGE not set - skipping container scan"
  else
    if trivy image --severity CRITICAL,HIGH --exit-code 1 "$IMAGE"; then
      pass "Container scan passed"
    else
      fail "Container scan found HIGH/CRITICAL vulnerabilities"
    fi
  fi
else
  warn "Trivy not installed - skipping container scan"
fi

# 4. TLS certificate expiration (optional)
echo "🔐 TLS certificate check..."
HOST=${PUBLIC_HOSTNAME:-parts-finder.example.com}
if echo | openssl s_client -servername "$HOST" -connect "$HOST:443" 2>/dev/null | openssl x509 -noout -dates > /tmp/cert_dates 2>/dev/null; then
  pass "TLS certificate readable for $HOST"
else
  warn "Could not validate TLS certificate for $HOST"
fi

# 5. Infrastructure security (Terraform basic validation)
echo "🏗️  Infrastructure configuration check..."
if command -v terraform > /dev/null 2>&1 && [ -d infrastructure ]; then
  (cd infrastructure && terraform fmt -check -recursive > /dev/null 2>&1) && pass "Terraform formatting OK" || warn "Terraform formatting issues"
else
  warn "Terraform not installed or infrastructure folder missing"
fi

echo ""
echo "================================"
echo "Security Check Summary:"
echo "  ❌ Failed: $FAILED"
echo "  ⚠️  Warnings: $WARNINGS"
echo "================================"

if [ "$FAILED" -gt 0 ]; then
  echo ""
  echo "❌ Security checks failed. Fix issues before deploying."
  exit 1
fi

echo ""
echo "✅ Security checks completed (warnings allowed)."
exit 0
