# AWS setup

## Permissions
The applying principal (user/role) needs permission to manage:
- EKS, EC2, IAM, KMS
- RDS, ElastiCache
- CloudWatch, SNS
- S3, DynamoDB (state backend)
- Route53 + ACM (if DNS module enabled)

## Backend bootstrap
The scripts can bootstrap the backend bucket and DynamoDB lock table:

```bash
cd terraform
./scripts/init.sh dev
```

You can skip bootstrap if you manage the backend separately:

```bash
SKIP_BOOTSTRAP=true ./scripts/init.sh dev
```
