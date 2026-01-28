# Terraform Configuration for Tertiary Backup Region (eu-west-1) - Cold Storage

# Provider Configuration
terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  
  backend "s3" {
    bucket = "bc-dr-terraform-state"
    key    = "tertiary-backup-region/terraform.tfstate"
    region = "eu-west-1"
    encrypt = true
  }
}

provider "aws" {
  region = var.tertiary_region
  
  default_tags {
    tags = {
      Environment = var.environment
      Region      = var.tertiary_region
      Project     = "BC-DR-Implementation"
      Role        = "tertiary-backup"
      ManagedBy   = "Terraform"
    }
  }
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

data "aws_region" "current" {}

# Variables
variable "environment" {
  description = "Environment name"
  type        = string
  default     = "production"
}

variable "primary_region" {
  description = "Primary region"
  type        = string
  default     = "us-east-1"
}

variable "secondary_region" {
  description = "Secondary region"
  type        = string
  default     = "us-west-2"
}

variable "tertiary_region" {
  description = "Tertiary backup region"
  type        = string
  default     = "eu-west-1"
}

variable "cluster_name" {
  description = "Tertiary backup region identifier"
  type        = string
  default     = "bc-dr-tertiary-backup"
}

# Tertiary region storage configuration
variable "backup_retention_config" {
  description = "Backup retention configuration for tertiary region"
  type = object({
    daily_retention_days     = number
    weekly_retention_weeks   = number
    monthly_retention_months = number
    yearly_retention_years   = number
    compliance_retention_years = number
  })
  
  default = {
    daily_retention_days     = 90
    weekly_retention_weeks   = 52    # 1 year
    monthly_retention_months = 24    # 2 years
    yearly_retention_years   = 7     # 7 years for compliance
    compliance_retention_years = 7   # 7 years for compliance
  }
}

variable "compliance_config" {
  description = "Compliance and audit configuration"
  type = object({
    enable_immutable_backups = bool
    enable_worm_storage = bool
    enable_audit_logging = bool
    retention_lock_enabled = bool
  })
  
  default = {
    enable_immutable_backups = true
    enable_worm_storage = true
    enable_audit_logging = true
    retention_lock_enabled = true
  }
}

# Data sources for cross-region access
data "terraform_remote_state" "primary" {
  backend = "s3"
  config = {
    bucket = "bc-dr-terraform-state"
    key    = "primary-region/terraform.tfstate"
    region = var.primary_region
  }
}

data "terraform_remote_state" "secondary" {
  backend = "s3"
  config = {
    bucket = "bc-dr-terraform-state"
    key    = "secondary-region/terraform.tfstate"
    region = var.secondary_region
  }
}

# VPC Configuration - Minimal for tertiary region
module "vpc" {
  source = "terraform-aws-modules/vpc/aws"
  version = "5.0.0"

  name = "${var.cluster_name}-vpc"
  cidr = "10.2.0.0/16"  # Different CIDR from other regions

  azs             = slice(data.aws_availability_zones.available.names, 0, 2)  # Only 2 AZs for cost savings
  private_subnets = ["10.2.1.0/24", "10.2.2.0/24"]
  public_subnets  = ["10.2.101.0/24", "10.2.102.0/24"]

  enable_nat_gateway   = false  # No NAT needed for backup-only region
  enable_vpn_gateway   = false
  enable_dns_hostnames = true
  enable_dns_support   = true

  # Security Groups
  create_security_group = true
  enable_flow_log       = false  # Disable for cost savings

  tags = {
    Name = "${var.cluster_name}-vpc"
    Role = "tertiary-backup"
  }
}

# S3 Backup Storage for Tertiary Region
# Long-term storage for compliance and disaster recovery
resource "aws_s3_bucket" "long_term_backups" {
  bucket = "${var.cluster_name}-long-term-backups-${random_string.tertiary_bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-long-term-backups"
    Environment = var.environment
    BackupType = "long-term"
    Region = var.tertiary_region
    Purpose = "compliance-disaster-recovery"
  }
}

resource "random_string" "tertiary_bucket_suffix" {
  length  = 8
  special = false
  upper   = false
}

# S3 Bucket Versioning for Tertiary
resource "aws_s3_bucket_versioning" "long_term_backups" {
  bucket = aws_s3_bucket.long_term_backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket Encryption for Tertiary
resource "aws_s3_bucket_server_side_encryption_configuration" "long_term_backups" {
  bucket = aws_s3_bucket.long_term_backups.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_tertiary.arn
    }
  }
}

# S3 Lifecycle Configuration for Tertiary - Long-term retention
resource "aws_s3_bucket_lifecycle_configuration" "long_term_backups" {
  bucket = aws_s3_bucket.long_term_backups.id

  rule {
    id     = "compliance_backups_7_year_retention"
    status = "Enabled"

    filter {
      prefix = "compliance/"
    }

    expiration {
      days = var.backup_retention_config.compliance_retention_years * 365  # 7 years
    }

    transitions {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = 90
      storage_class = "GLACIER"
    }

    transitions {
      days          = 365
      storage_class = "DEEP_ARCHIVE"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_config.compliance_retention_years * 365
    }

    # Retention lock for compliance
    dynamic "object_lock_configuration" {
      for_each = var.compliance_config.retention_lock_enabled ? [1] : []
      content {
        object_lock_enabled = "Enabled"
      }
    }
  }

  rule {
    id     = "yearly_backups_7_year_retention"
    status = "Enabled"

    filter {
      prefix = "yearly/"
    }

    expiration {
      days = var.backup_retention_config.yearly_retention_years * 365  # 7 years
    }

    transitions {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = 90
      storage_class = "GLACIER"
    }

    transitions {
      days          = 365
      storage_class = "DEEP_ARCHIVE"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_config.yearly_retention_years * 365
    }
  }

  rule {
    id     = "monthly_backups_2_year_retention"
    status = "Enabled"

    filter {
      prefix = "monthly/"
    }

    expiration {
      days = var.backup_retention_config.monthly_retention_months * 30  # 2 years
    }

    transitions {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = 90
      storage_class = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_config.monthly_retention_months * 30
    }
  }

  rule {
    id     = "weekly_backups_1_year_retention"
    status = "Enabled"

    filter {
      prefix = "weekly/"
    }

    expiration {
      days = var.backup_retention_config.weekly_retention_weeks * 7  # 1 year
    }

    transitions {
      days          = 30
      storage_class = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_config.weekly_retention_weeks * 7
    }
  }
}

# S3 Replication from Primary and Secondary Regions
resource "aws_s3_bucket_replication_configuration" "long_term_backups" {
  role   = aws_iam_role.s3_tertiary_replication.arn

  rule {
    id     = "replicate_from_primary"
    status = "Enabled"
    priority = 1

    destination {
      bucket        = aws_s3_bucket.long_term_backups.arn
      storage_class = "GLACIER"
      replication_time {
        status = "Enabled"
        time {
          hours = 24  # Daily replication for tertiary
        }
      }
      access_control_translation {
        owner = "Destination"
      }
      metrics {
        status = "Enabled"
        event_threshold {
          hours = 24
        }
      }
    }

    source_selection_criteria {
      sse_kms_encrypted_objects {
        enabled = true
      }
    }

    filter {
      prefix = ""
    }
  }

  rule {
    id     = "replicate_from_secondary"
    status = "Enabled"
    priority = 2

    destination {
      bucket        = aws_s3_bucket.long_term_backups.arn
      storage_class = "GLACIER"
      replication_time {
        status = "Enabled"
        time {
          hours = 24  # Daily replication for tertiary
        }
      }
      access_control_translation {
        owner = "Destination"
      }
      metrics {
        status = "Enabled"
        event_threshold {
          hours = 24
        }
      }
    }

    source_selection_criteria {
      sse_kms_encrypted_objects {
        enabled = true
      }
    }

    filter {
      prefix = ""
    }
  }
}

# IAM Role for S3 Tertiary Replication
data "aws_iam_policy_document" "s3_tertiary_replication_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["s3.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "s3_tertiary_replication" {
  name = "${var.cluster_name}-s3-tertiary-replication-role"
  assume_role_policy = data.aws_iam_policy_document.s3_tertiary_replication_assume_role.json
}

# S3 Replication Policy for Tertiary
data "aws_iam_policy_document" "s3_tertiary_replication_policy" {
  statement {
    actions = [
      "s3:GetObjectVersionForReplication",
      "s3:GetObjectVersionAcl",
      "s3:GetObjectVersionTagging"
    ]
    resources = [
      "${data.terraform_remote_state.primary.outputs.database_backup_bucket}/*",
      "${data.terraform_remote_state.primary.outputs.config_backup_bucket}/*",
      "${data.terraform_remote_state.primary.outputs.iac_backup_bucket}/*",
      "${data.terraform_remote_state.secondary.outputs.backup_replica_bucket}/*"
    ]
  }

  statement {
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
      "s3:GetBucketVersioning"
    ]
    resources = [
      data.terraform_remote_state.primary.outputs.database_backup_bucket,
      data.terraform_remote_state.primary.outputs.config_backup_bucket,
      data.terraform_remote_state.primary.outputs.iac_backup_bucket,
      data.terraform_remote_state.secondary.outputs.backup_replica_bucket
    ]
  }

  statement {
    actions = [
      "s3:ReplicateObject",
      "s3:ReplicateDelete",
      "s3:ReplicateTags"
    ]
    resources = ["${aws_s3_bucket.long_term_backups.arn}/*"]
  }
}

resource "aws_iam_policy" "s3_tertiary_replication" {
  name   = "${var.cluster_name}-s3-tertiary-replication-policy"
  policy = data.aws_iam_policy_document.s3_tertiary_replication_policy.json
}

resource "aws_iam_role_policy_attachment" "s3_tertiary_replication" {
  role       = aws_iam_role.s3_tertiary_replication.name
  policy_arn = aws_iam_policy.s3_tertiary_replication.arn
}

# S3 Bucket Public Access Block
resource "aws_s3_bucket_public_access_block" "long_term_backups" {
  bucket                  = aws_s3_bucket.long_term_backups.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 Object Lock Configuration for Compliance
resource "aws_s3_bucket_object_lock_configuration" "long_term_backups" {
  bucket = aws_s3_bucket.long_term_backups.id

  rule {
    default_retention {
      mode = "COMPLIANCE"
      days = var.backup_retention_config.compliance_retention_years * 365  # 7 years
    }
  }
}

# S3 Bucket Ownership Controls
resource "aws_s3_bucket_ownership_controls" "long_term_backups" {
  bucket = aws_s3_bucket.long_term_backups.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# Infrastructure as Code Archive Storage
resource "aws_s3_bucket" "iac_archive" {
  bucket = "${var.cluster_name}-iac-archive-${random_string.tertiary_bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-iac-archive"
    Environment = var.environment
    BackupType = "iac-archive"
    Region = var.tertiary_region
    Purpose = "infrastructure-code-archive"
  }
}

resource "aws_s3_bucket_versioning" "iac_archive" {
  bucket = aws_s3_bucket.iac_archive.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "iac_archive" {
  bucket = aws_s3_bucket.iac_archive.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_tertiary.arn
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "iac_archive" {
  bucket = aws_s3_bucket.iac_archive.id

  rule {
    id     = "iac_archive_indefinite_retention"
    status = "Enabled"

    expiration {
      days = 2555  # 7 years, effectively indefinite for IaC
    }

    transitions {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = 90
      storage_class = "GLACIER"
    }

    transitions {
      days          = 365
      storage_class = "DEEP_ARCHIVE"
    }

    noncurrent_version_expiration {
      noncurrent_days = 2555
    }
  }
}

# Audit Log Storage (Immutable)
resource "aws_s3_bucket" "audit_logs" {
  bucket = "${var.cluster_name}-audit-logs-${random_string.tertiary_bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-audit-logs"
    Environment = var.environment
    BackupType = "audit-logs"
    Region = var.tertiary_region
    Purpose = "immutable-audit-trail"
  }
}

resource "aws_s3_bucket_versioning" "audit_logs" {
  bucket = aws_s3_bucket.audit_logs.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "audit_logs" {
  bucket = aws_s3_bucket.audit_logs.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_tertiary.arn
    }
  }
}

resource "aws_s3_bucket_object_lock_configuration" "audit_logs" {
  bucket = aws_s3_bucket.audit_logs.id

  rule {
    default_retention {
      mode = "COMPLIANCE"
      days = var.backup_retention_config.compliance_retention_years * 365  # 7 years
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "audit_logs" {
  bucket = aws_s3_bucket.audit_logs.id

  rule {
    id     = "audit_logs_indefinite_retention"
    status = "Enabled"

    expiration {
      days = var.backup_retention_config.compliance_retention_years * 365  # 7 years
    }

    transitions {
      days          = 30
      storage_class = "GLACIER"
    }

    transitions {
      days          = 90
      storage_class = "DEEP_ARCHIVE"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_config.compliance_retention_years * 365
    }
  }
}

# Compliance and Audit Lambda Functions
resource "aws_lambda_function" "audit_logger" {
  filename         = "lambda/audit-logger.zip"
  function_name    = "${var.cluster_name}-audit-logger"
  role            = aws_iam_role.lambda_audit.arn
  handler         = "index.handler"
  runtime         = "python3.9"
  timeout         = 60
  memory_size     = 128

  environment {
    variables = {
      AUDIT_LOG_BUCKET = aws_s3_bucket.audit_logs.bucket
      KMS_KEY_ID = aws_kms_key.s3_tertiary.arn
      RETENTION_DAYS = var.backup_retention_config.compliance_retention_years * 365
    }
  }

  tags = {
    Environment = var.environment
    Function    = "audit-logger"
  }
}

# Lambda for Compliance Reporting
resource "aws_lambda_function" "compliance_reporter" {
  filename         = "lambda/compliance-reporter.zip"
  function_name    = "${var.cluster_name}-compliance-reporter"
  role            = aws_iam_role.lambda_compliance.arn
  handler         = "index.handler"
  runtime         = "python3.9"
  timeout         = 300
  memory_size     = 256

  environment {
    variables = {
      PRIMARY_BUCKET = data.terraform_remote_state.primary.outputs.database_backup_bucket
      SECONDARY_BUCKET = data.terraform_remote_state.secondary.outputs.backup_replica_bucket
      TERTIARY_BUCKET = aws_s3_bucket.long_term_backups.bucket
      AUDIT_BUCKET = aws_s3_bucket.audit_logs.bucket
      REPORT_EMAIL = "compliance@company.com"
    }
  }

  tags = {
    Environment = var.environment
    Function    = "compliance-reporter"
  }
}

# IAM Roles for Lambda Functions
data "aws_iam_policy_document" "lambda_audit_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda_audit" {
  name = "${var.cluster_name}-lambda-audit-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_audit_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_audit_basic" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
  role       = aws_iam_role.lambda_audit.name
}

resource "aws_iam_role_policy" "lambda_audit" {
  name   = "${var.cluster_name}-lambda-audit-policy"
  role   = aws_iam_role.lambda_audit.id
  policy = data.aws_iam_policy_document.lambda_audit_policy.json
}

data "aws_iam_policy_document" "lambda_audit_policy" {
  statement {
    actions = [
      "s3:PutObject",
      "s3:PutObjectAcl",
      "s3:PutObjectTagging"
    ]
    resources = ["${aws_s3_bucket.audit_logs.arn}/*"]
  }

  statement {
    actions = [
      "s3:ListBucket"
    ]
    resources = [aws_s3_bucket.audit_logs.arn]
  }

  statement {
    actions = [
      "kms:Encrypt",
      "kms:Decrypt",
      "kms:GenerateDataKey"
    ]
    resources = [aws_kms_key.s3_tertiary.arn]
  }

  statement {
    actions = [
      "logs:CreateLogGroup",
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]
    resources = ["*"]
  }
}

data "aws_iam_policy_document" "lambda_compliance_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda_compliance" {
  name = "${var.cluster_name}-lambda-compliance-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_compliance_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_compliance_basic" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
  role       = aws_iam_role.lambda_compliance.name
}

resource "aws_iam_role_policy" "lambda_compliance" {
  name   = "${var.cluster_name}-lambda-compliance-policy"
  role   = aws_iam_role.lambda_compliance.id
  policy = data.aws_iam_policy_document.lambda_compliance_policy.json
}

data "aws_iam_policy_document" "lambda_compliance_policy" {
  statement {
    actions = [
      "s3:ListBucket",
      "s3:GetObject",
      "s3:GetObjectTagging"
    ]
    resources = [
      data.terraform_remote_state.primary.outputs.database_backup_bucket,
      data.terraform_remote_state.secondary.outputs.backup_replica_bucket,
      aws_s3_bucket.long_term_backups.arn,
      aws_s3_bucket.audit_logs.arn
    ]
  }

  statement {
    actions = [
      "s3:PutObject",
      "s3:PutObjectAcl"
    ]
    resources = ["${aws_s3_bucket.audit_logs.arn}/*"]
  }

  statement {
    actions = [
      "kms:Decrypt"
    ]
    resources = [
      aws_kms_key.s3_tertiary.arn
    ]
  }

  statement {
    actions = [
      "ses:SendEmail",
      "ses:SendRawEmail"
    ]
    resources = ["*"]
  }

  statement {
    actions = [
      "logs:CreateLogGroup",
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]
    resources = ["*"]
  }
}

# EventBridge Rules for Compliance and Audit
resource "aws_cloudwatch_event_rule" "backup_compliance_check" {
  name        = "${var.cluster_name}-backup-compliance-check"
  description = "Daily backup compliance check"

  schedule_expression = "cron(0 6 * * ? *)"  # 6 AM UTC daily

  tags = {
    Environment = var.environment
  }
}

resource "aws_cloudwatch_event_target" "backup_compliance_check" {
  rule = aws_cloudwatch_event_rule.backup_compliance_check.name
  arn  = aws_lambda_function.compliance_reporter.arn
}

resource "aws_lambda_permission" "backup_compliance_check" {
  statement_id  = "AllowExecutionFromCloudWatch"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.compliance_reporter.arn
  principal     = "events.amazonaws.com"
  source_arn     = aws_cloudwatch_event_rule.backup_compliance_check.arn
}

# KMS Key for S3 Tertiary Backups
resource "aws_kms_key" "s3_tertiary" {
  description             = "S3 backup encryption key - Tertiary"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-s3-tertiary-kms"
    Environment = var.environment
    Purpose = "tertiary-backup-encryption"
  }
}

resource "aws_kms_alias" "s3_tertiary" {
  name          = "alias/${var.cluster_name}-s3-tertiary"
  target_key_id = aws_kms_key.s3_tertiary.key_id
}

# CloudWatch Log Group for Tertiary Monitoring
resource "aws_cloudwatch_log_group" "tertiary_monitoring" {
  name              = "/aws/tertiary-backup/${var.cluster_name}"
  retention_in_days = 2555  # 7 years
  kms_key_id       = aws_kms_key.s3_tertiary.arn
}

# S3 Access Logging for Tertiary Buckets
resource "aws_s3_bucket" "tertiary_access_logs" {
  bucket = "${var.cluster_name}-tertiary-access-logs-${random_string.tertiary_bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-tertiary-access-logs"
    Environment = var.environment
    Type = "access-logs-tertiary"
  }
}

resource "aws_s3_bucket_public_access_block" "tertiary_access_logs" {
  bucket                  = aws_s3_bucket.tertiary_access_logs.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "tertiary_access_logs" {
  bucket = aws_s3_bucket.tertiary_access_logs.id

  rule {
    id     = "tertiary_access_logs_retention"
    status = "Enabled"

    expiration {
      days = 2555  # 7 years
    }

    transitions {
      days          = 90
      storage_class = "GLACIER"
    }

    transitions {
      days          = 365
      storage_class = "DEEP_ARCHIVE"
    }
  }
}

# Outputs
output "tertiary_backup_outputs" {
  value = {
    vpc_id = module.vpc.vpc_id
    vpc_cidr = module.vpc.vpc_cidr_block
    private_subnet_ids = module.vpc.private_subnets
    public_subnet_ids = module.vpc.public_subnets
    long_term_backup_bucket = aws_s3_bucket.long_term_backups.bucket
    iac_archive_bucket = aws_s3_bucket.iac_archive.bucket
    audit_logs_bucket = aws_s3_bucket.audit_logs.bucket
    tertiary_access_logs_bucket = aws_s3_bucket.tertiary_access_logs.bucket
    backup_compliance_check_rule = aws_cloudwatch_event_rule.backup_compliance_check.name
    compliance_reporter_function = aws_lambda_function.compliance_reporter.function_name
    audit_logger_function = aws_lambda_function.audit_logger.function_name
    kms_key_arn = aws_kms_key.s3_tertiary.arn
  }
}