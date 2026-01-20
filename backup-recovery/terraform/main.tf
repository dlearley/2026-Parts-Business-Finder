# Terraform Main Configuration for Backup & DR Infrastructure
# This file sets up the core infrastructure for backup and disaster recovery

terraform {
  required_version = ">= 1.5.0"
  
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }
  
  backend "s3" {
    bucket         = "parts-finder-terraform-state"
    key            = "backup-recovery/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "terraform-state-lock"
  }
  
  # Enable uniform resource naming
  # Uncomment when ready to use Terraform Cloud/Enterprise
  # cloud {
  #   organization = "parts-finder"
  #   workspaces {
  #     name = "backup-recovery"
  #   }
  # }
}

# Provider Configuration
provider "aws" {
  alias = "primary"
  region = var.aws_primary_region
  
  default_tags {
    tags = {
      Environment = var.environment
      Project     = "parts-finder"
      ManagedBy   = "terraform"
      Purpose     = "backup-recovery"
    }
  }
}

provider "aws" {
  alias = "secondary"
  region = var.aws_secondary_region
  
  default_tags {
    tags = {
      Environment = var.environment
      Project     = "parts-finder"
      ManagedBy   = "terraform"
      Purpose     = "backup-recovery-dr"
    }
  }
}

# Random ID for resource naming
resource "random_id" "id" {
  byte_length = 4
}

# Local values
locals {
  primary_region    = var.aws_primary_region
  secondary_region  = var.aws_secondary_region
  environment       = var.environment
  app_name          = var.app_name
  
  # Resource naming
  name_prefix       = "${local.app_name}-${local.environment}-${random_id.id.hex}"
  
  # Tags
  common_tags = {
    Environment = local.environment
    Project     = local.app_name
    ManagedBy   = "terraform"
    Purpose     = "backup-recovery"
  }
}

# Input Variables
variable "aws_primary_region" {
  description = "Primary AWS region"
  type        = string
  default     = "us-east-1"
}

variable "aws_secondary_region" {
  description = "Secondary AWS region for disaster recovery"
  type        = string
  default     = "us-west-2"
}

variable "environment" {
  description = "Environment name (production, staging, development)"
  type        = string
  default     = "production"
}

variable "app_name" {
  description = "Application name"
  type        = string
  default     = "parts-finder"
}

variable "db_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.r6g.2xlarge"
}

variable "db_allocated_storage" {
  description = "RDS allocated storage in GB"
  type        = number
  default     = 500
}

variable "db_backup_retention" {
  description = "RDS backup retention period in days"
  type        = number
  default     = 30
}

variable "enable_multi_az" {
  description = "Enable Multi-AZ deployment"
  type        = bool
  default     = true
}

variable "enable_cross_region_replica" {
  description = "Enable cross-region replica"
  type        = bool
  default     = true
}

variable "backup_retention_days" {
  description = "Backup retention period in days"
  type        = number
  default     = 30
}

# Output Variables
output "primary_region" {
  description = "Primary region name"
  value       = local.primary_region
}

output "secondary_region" {
  description = "Secondary region name"
  value       = local.secondary_region
}

output "name_prefix" {
  description = "Resource name prefix"
  value       = local.name_prefix
}

output "kms_key_id" {
  description = "KMS key ID for encryption"
  value       = module.kms.key_id
  sensitive   = true
}

output "rds_endpoint" {
  description = "RDS primary endpoint"
  value       = module.rds.primary_endpoint
  sensitive   = true
}

output "rds_reader_endpoint" {
  description = "RDS reader endpoint"
  value       = module.rds.reader_endpoint
  sensitive   = true
}

output "s3_backup_bucket_id" {
  description = "S3 backup bucket ID"
  value       = module.s3_backup.bucket_id
}

output "s3_backup_bucket_arn" {
  description = "S3 backup bucket ARN"
  value       = module.s3_backup.bucket_arn
}

output "elasticache_cluster_id" {
  description = "ElastiCache cluster ID"
  value       = module.elasticache.cluster_id
}

output "backup_vault_arn" {
  description = "AWS Backup vault ARN"
  value       = module.backup_vault.vault_arn
}

# Module Inclusions
module "kms" {
  source = "./modules/kms"
  
  providers = {
    aws = aws.primary
  }
  
  name_prefix       = local.name_prefix
  environment       = local.environment
  enable_key_rotation = true
  deletion_window_in_days = 30
}

module "rds" {
  source = "./modules/rds"
  
  providers = {
    aws = aws.primary
  }
  
  name_prefix            = local.name_prefix
  environment            = local.environment
  db_instance_class      = var.db_instance_class
  db_allocated_storage   = var.db_allocated_storage
  db_backup_retention    = var.db_backup_retention
  enable_multi_az        = var.enable_multi_az
  kms_key_id             = module.kms.key_id
  
  # Cross-region replica
  enable_cross_region_replica = var.enable_cross_region_replica
  secondary_region            = var.aws_secondary_region
  secondary_kms_key_id        = module.kms.secondary_key_id
}

module "s3_backup" {
  source = "./modules/s3-backup"
  
  providers = {
    aws = aws.primary
  }
  
  name_prefix       = local.name_prefix
  environment       = local.environment
  kms_key_id        = module.kms.key_id
  
  # Cross-region replication
  enable_replication    = true
  secondary_region      = var.aws_secondary_region
  secondary_kms_key_id  = module.kms.secondary_key_id
}

module "elasticache" {
  source = "./modules/elasticache"
  
  providers = {
    aws = aws.primary
  }
  
  name_prefix    = local.name_prefix
  environment    = local.environment
  num_cache_nodes = 2
  
  # Multi-AZ
  enable_multi_az = var.enable_multi_az
}

module "backup_vault" {
  source = "./modules/backup-vault"
  
  providers = {
    aws = aws.primary
  }
  
  name_prefix    = local.name_prefix
  environment    = local.environment
  kms_key_id     = module.kms.key_id
}

# CloudWatch Alarms
module "monitoring" {
  source = "./modules/monitoring"
  
  providers = {
    aws = aws.primary
  }
  
  name_prefix      = local.name_prefix
  environment      = local.environment
  rds_instance_id  = module.rds.instance_id
  s3_bucket_id     = module.s3_backup.bucket_id
  sns_topic_arns = {
    critical = "arn:aws:sns:${local.primary_region}:${data.aws_caller_identity.current.account_id}:critical-alerts"
    warning  = "arn:aws:sns:${local.primary_region}:${data.aws_caller_identity.current.account_id}:warning-alerts"
  }
}

# Data Sources
data "aws_caller_identity" "current" {}
data "aws_availability_zones" "primary" {
  state = "available"
}

# Resource: SSM Parameter for configuration
resource "aws_ssm_parameter" "backup_config" {
  name        = "/${local.app_name}/${local.environment}/backup/config"
  type        = "SecureString"
  value       = jsonencode({
    rds_endpoint          = module.rds.primary_endpoint
    rds_reader_endpoint   = module.rds.reader_endpoint
    s3_backup_bucket      = module.s3_backup.bucket_id
    elasticache_endpoint  = module.elasticache.cluster_endpoint
    backup_vault_arn      = module.backup_vault.vault_arn
    kms_key_id            = module.kms.key_id
  })
  
  tags = local.common_tags
}

# Resource: SSM Parameter for secrets
resource "aws_ssm_parameter" "db_password" {
  name        = "/${local.app_name}/${local.environment}/db/password"
  type        = "SecureString"
  value       = random_password.db_password.result
  key_id      = module.kms.key_id
  
  tags = local.common_tags
}

# Resource: Random password for database
resource "random_password" "db_password" {
  length           = 32
  special          = true
  override_special = "!@#$%&*()-_=+[]{}"
}

# Resource: Secret in Secrets Manager
resource "aws_secretsmanager_secret" "db_credentials" {
  name        = "${local.app_name}/${local.environment}/rds/credentials"
  description = "Database credentials for Parts Finder"
  
  kms_key_id = module.kms.key_id
  
  tags = local.common_tags
}

resource "aws_secretsmanager_secret_version" "db_credentials" {
  secret_id = aws_secretsmanager_secret.db_credentials.id
  secret_string = jsonencode({
    username = "db_admin"
    password = random_password.db_password.result
    host     = module.rds.primary_endpoint
    port     = 5432
    database = local.app_name
  })
}
