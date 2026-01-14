# Infrastructure as Code

This directory contains Terraform configuration for deploying the Parts Business Finder infrastructure to AWS.

## Prerequisites

- Terraform >= 1.0
- AWS CLI configured with appropriate credentials
- S3 bucket for Terraform state
- DynamoDB table for state locking

## Structure

```
infrastructure/
├── main.tf              # Primary resources (VPC, ECS, RDS, etc.)
├── variables.tf         # Input variables
├── outputs.tf           # Output values
├── auto-scaling.tf      # ECS auto-scaling configuration
├── environments/
│   ├── dev.tfvars       # Development environment
│   ├── staging.tfvars   # Staging environment
│   └── production.tfvars # Production environment
└── README.md
```

## Setup

### 1. Configure Backend

Create an S3 bucket and DynamoDB table for state management:

```bash
aws s3 mb s3://your-terraform-state-bucket --region us-east-1
aws dynamodb create-table \
  --table-name terraform-state-lock \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

### 2. Initialize Terraform

```bash
cd infrastructure
terraform init \
  -backend-config="bucket=your-terraform-state-bucket" \
  -backend-config="region=us-east-1"
```

## Deployment

### Development

```bash
terraform plan -var-file=environments/dev.tfvars -var="db_username=parts_finder_dev"
terraform apply -var-file=environments/dev.tfvars -var="db_username=parts_finder_dev"
```

### Staging

```bash
terraform plan -var-file=environments/staging.tfvars -var="db_username=parts_finder_staging"
terraform apply -var-file=environments/staging.tfvars -var="db_username=parts_finder_staging"
```

### Production

```bash
# Review plan carefully
terraform plan -var-file=environments/production.tfvars -var="db_username=parts_finder_prod"

# Require approval
terraform apply -var-file=environments/production.tfvars -var="db_username=parts_finder_prod"
```

## Resources Created

- **VPC:** 10.0.0.0/16 with public and private subnets across 2 AZs
- **ALB:** Application Load Balancer for incoming traffic
- **ECS Cluster:** Fargate-based container orchestration
- **RDS:** PostgreSQL 15 with automated backups
- **ElastiCache:** Redis for caching
- **CloudWatch:** Log groups for application logs
- **Secrets Manager:** Secure storage for DATABASE_URL
- **Security Groups:** Network access controls

## Blue-Green Deployment

Two ECS services are created:
- `parts-finder-service-blue-<env>`
- `parts-finder-service-green-<env>`

Only one receives traffic at a time via ALB target group switching.

## Outputs

After `terraform apply`, you'll see outputs including:

- `alb_dns_name` - Load balancer DNS for the application
- `rds_endpoint` - Database endpoint
- `redis_endpoint` - Cache endpoint
- `target_group_blue_arn` - Blue target group ARN
- `target_group_green_arn` - Green target group ARN

## Secrets

Database password is generated automatically and stored in AWS Secrets Manager.

Retrieve the connection string:

```bash
aws secretsmanager get-secret-value \
  --secret-id parts-finder/db-url/production \
  --query SecretString \
  --output text
```

## Cleanup

**Warning:** This will destroy all resources.

```bash
terraform destroy -var-file=environments/<env>.tfvars -var="db_username=<user>"
```

## Best Practices

- Always run `terraform plan` before `apply`
- Use workspaces or separate state files per environment
- Review diffs carefully for production
- Keep `tfvars` files with sensitive data out of version control
- Enable deletion protection for production resources
