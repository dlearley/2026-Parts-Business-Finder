#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT=${1:-production}
TF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

cd "$TF_DIR"

BACKEND_BUCKET=${TF_BACKEND_BUCKET:-parts-finder-terraform-state}
BACKEND_REGION=${TF_BACKEND_REGION:-us-east-1}
LOCK_TABLE=${TF_LOCK_TABLE:-terraform-locks}
STATE_KEY=${TF_STATE_KEY:-"${ENVIRONMENT}/terraform.tfstate"}

terraform init \
  -migrate-state \
  -backend-config="bucket=${BACKEND_BUCKET}" \
  -backend-config="region=${BACKEND_REGION}" \
  -backend-config="dynamodb_table=${LOCK_TABLE}" \
  -backend-config="key=${STATE_KEY}"
