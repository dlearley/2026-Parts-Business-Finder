#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT=${1:-dev}
TF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

cd "$TF_DIR"

BACKEND_BUCKET=${TF_BACKEND_BUCKET:-parts-finder-terraform-state}
BACKEND_REGION=${TF_BACKEND_REGION:-us-east-1}
LOCK_TABLE=${TF_LOCK_TABLE:-terraform-locks}
STATE_KEY=${TF_STATE_KEY:-"${ENVIRONMENT}/terraform.tfstate"}

if [[ "${SKIP_BOOTSTRAP:-false}" != "true" ]]; then
  if command -v aws >/dev/null 2>&1; then
    if ! aws s3api head-bucket --bucket "$BACKEND_BUCKET" 2>/dev/null; then
      echo "Creating state bucket: $BACKEND_BUCKET"
      aws s3api create-bucket --bucket "$BACKEND_BUCKET" --region "$BACKEND_REGION" \
        $( [[ "$BACKEND_REGION" != "us-east-1" ]] && echo "--create-bucket-configuration LocationConstraint=$BACKEND_REGION" )

      aws s3api put-bucket-versioning --bucket "$BACKEND_BUCKET" --versioning-configuration Status=Enabled
      aws s3api put-bucket-encryption --bucket "$BACKEND_BUCKET" --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
      aws s3api put-public-access-block --bucket "$BACKEND_BUCKET" --public-access-block-configuration 'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true'
    fi

    if ! aws dynamodb describe-table --table-name "$LOCK_TABLE" --region "$BACKEND_REGION" >/dev/null 2>&1; then
      echo "Creating DynamoDB lock table: $LOCK_TABLE"
      aws dynamodb create-table \
        --table-name "$LOCK_TABLE" \
        --attribute-definitions AttributeName=LockID,AttributeType=S \
        --key-schema AttributeName=LockID,KeyType=HASH \
        --billing-mode PAY_PER_REQUEST \
        --region "$BACKEND_REGION" >/dev/null
    fi
  else
    echo "aws CLI not found; skipping backend bootstrap"
  fi
fi

terraform init \
  -upgrade \
  -backend-config="bucket=${BACKEND_BUCKET}" \
  -backend-config="region=${BACKEND_REGION}" \
  -backend-config="dynamodb_table=${LOCK_TABLE}" \
  -backend-config="key=${STATE_KEY}"
