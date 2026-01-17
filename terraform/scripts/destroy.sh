#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT=${1:-dev}
TF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

cd "$TF_DIR"

terraform destroy -var-file="environments/${ENVIRONMENT}.tfvars"
