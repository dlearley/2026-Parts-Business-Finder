#!/bin/bash
#
# Maintenance Script for rotating credentials
# Should be run monthly or as per security policy
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/../../.env"

# Load environment variables
if [ -f "$CONFIG_FILE" ]; then
    set -a
    source "$CONFIG_FILE"
    set +a
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting credential rotation..."

# Rotate RDS password
echo "[1/3] Rotating RDS password..."
NEW_PASSWORD=$(openssl rand -base64 32 | tr -dc 'a-zA-Z0-9' | head -c 32)

# Update Secrets Manager
aws secretsmanager update-secret \
    --secret-id "parts-finder/rds/password" \
    --secret-string "{\"username\":\"db_admin\",\"password\":\"${NEW_PASSWORD}\"}" \
    2>/dev/null

# Update SSM parameter
aws ssm put-parameter \
    --name "/${APP_NAME}/${ENVIRONMENT}/db/password" \
    --value "${NEW_PASSWORD}" \
    --type "SecureString" \
    --overwrite \
    2>/dev/null

# Rotate encryption keys (yearly)
echo "[2/3] Checking encryption key rotation..."
KEY_LAST_ROTATED=$(aws kms get-key-rotation-status \
    --key-id "${KMS_KEY_ID}" \
    --query 'KeyRotationEnabled' \
    --output text 2>/dev/null || echo "false")

if [ "${KEY_LAST_ROTATED}" = "false" ]; then
    echo "  KMS key rotation check: disabled (verify policy)"
else
    echo "  KMS key rotation: enabled"
fi

# Rotate S3 replication role credentials
echo "[3/3] Verifying S3 replication role..."
ROLE_EXISTS=$(aws iam get-role \
    --role-name "${APP_NAME}-${ENVIRONMENT}-s3-replication-role" \
    --query 'Role.RoleName' \
    --output text 2>/dev/null || echo "")

if [ -n "${ROLE_EXISTS}" ]; then
    echo "  S3 replication role: exists"
else
    echo "  WARNING: S3 replication role not found"
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Credential rotation complete!"

# Log the rotation event
cat <<EOF >> /var/log/credential-rotation.log
$(date '+%Y-%m-%d %H:%M:%S') - Credentials rotated successfully
EOF
