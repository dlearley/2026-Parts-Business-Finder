#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT=${1:-dev}
TF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

cd "$TF_DIR"

if [[ ! -f tfplan ]]; then
  terraform plan -var-file="environments/${ENVIRONMENT}.tfvars" -out=tfplan
fi

terraform apply tfplan
