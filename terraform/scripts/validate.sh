#!/usr/bin/env bash
set -euo pipefail

TF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$TF_DIR"

terraform fmt -check -recursive
terraform init -backend=false >/dev/null
terraform validate

if command -v tfsec >/dev/null 2>&1; then
  tfsec .
else
  echo "tfsec not installed; skipping"
fi

if command -v infracost >/dev/null 2>&1; then
  infracost breakdown --path . --format table
else
  echo "infracost not installed; skipping"
fi
