# Infrastructure Configuration for PostgreSQL 15 HA Setup

terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    postgresql = {
      source  = "cyrilgdn/postgresql"
      version = "~> 1.20"
    }
  }
  required_version = ">= 1.0"
}

provider "aws" {
  region = var.aws_region
}

# VPC Configuration
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name        = "${var.environment}-db-vpc"
    Environment = var.environment
  }
}

# Database Subnets
resource "aws_subnet" "db_subnet_1" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.db_subnet_1_cidr
  availability_zone       = "${var.aws_region}a"
  map_public_ip_on_launch = false

  tags = {
    Name        = "${var.environment}-db-subnet-1"
    Environment = var.environment
  }
}

resource "aws_subnet" "db_subnet_2" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.db_subnet_2_cidr
  availability_zone       = "${var.aws_region}b"
  map_public_ip_on_launch = false

  tags = {
    Name        = "${var.environment}-db-subnet-2"
    Environment = var.environment
  }
}

# Database Subnet Group
resource "aws_db_subnet_group" "main" {
  name       = "${var.environment}-db-subnet-group"
  subnet_ids = [aws_subnet.db_subnet_1.id, aws_subnet.db_subnet_2.id]

  tags = {
    Name        = "${var.environment}-db-subnet-group"
    Environment = var.environment
  }
}

# Security Group
resource "aws_security_group" "db_sg" {
  name   = "${var.environment}-db-sg"
  vpc_id = aws_vpc.main.id

  ingress {
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    cidr_blocks = [var.vpc_cidr]
    description = "PostgreSQL access from VPC"
  }

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.admin_cidr]
    description = "SSH access for administration"
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "${var.environment}-db-sg"
    Environment = var.environment
  }
}

# Primary Database Instance
resource "aws_rds_cluster" "primary" {
  cluster_identifier      = "${var.environment}-postgres-cluster"
  engine                  = "aurora-postgresql"
  engine_version          = "15.4"
  database_name           = var.db_name
  master_username         = var.db_username
  master_password         = var.db_password
  backup_retention_period = 30
  preferred_backup_window = "03:00-04:00"
  skip_final_snapshot     = false
  storage_encrypted       = true
  kms_key_id              = aws_kms_key.db_key.arn

  vpc_security_group_ids = [aws_security_group.db_sg.id]
  db_subnet_group_name   = aws_db_subnet_group.main.name

  depends_on = [aws_db_subnet_group.main, aws_security_group.db_sg]

  tags = {
    Name        = "${var.environment}-postgres-cluster"
    Environment = var.environment
  }
}

# Database Instance for Primary (Writer)
resource "aws_rds_cluster_instance" "primary_instance" {
  identifier         = "${var.environment}-postgres-primary"
  cluster_identifier = aws_rds_cluster.primary.id
  instance_class     = var.db_instance_class
  engine             = "aurora-postgresql"
  engine_version     = "15.4"
  writer             = true

  tags = {
    Name        = "${var.environment}-postgres-primary"
    Environment = var.environment
    Role        = "primary"
  }
}

# Read Replica Instances
resource "aws_rds_cluster_instance" "replica_1" {
  count              = var.read_replica_count
  identifier         = "${var.environment}-postgres-replica-1"
  cluster_identifier = aws_rds_cluster.primary.id
  instance_class     = var.db_instance_class
  engine             = "aurora-postgresql"
  engine_version     = "15.4"
  writer             = false

  tags = {
    Name        = "${var.environment}-postgres-replica-1"
    Environment = var.environment
    Role        = "replica"
  }
}

# KMS Key for Encryption
resource "aws_kms_key" "db_key" {
  description = "KMS key for database encryption"
  deletion_window_in_days = 7

  tags = {
    Name        = "${var.environment}-db-key"
    Environment = var.environment
  }
}

# KMS Key Alias
resource "aws_kms_alias" "db_key_alias" {
  name          = "alias/${var.environment}-db-key"
  target_key_id = aws_kms_key.db_key.key_id
}

# S3 Bucket for Backups
resource "aws_s3_bucket" "db_backups" {
  bucket = "${var.environment}-db-backups-${random_string.bucket_suffix.result}"

  tags = {
    Name        = "${var.environment}-db-backups"
    Environment = var.environment
  }
}

# S3 Bucket Versioning
resource "aws_s3_bucket_versioning" "db_backups_versioning" {
  bucket = aws_s3_bucket.db_backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket Server-Side Encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "db_backups_encryption" {
  bucket = aws_s3_bucket.db_backups.id

  rule {
    apply_server_side_encryption_by_default {
      kms_master_key_id = aws_kms_key.db_key.arn
      sse_algorithm       = "aws:kms"
    }
  }
}

# S3 Bucket Lifecycle for Glacier Transition
resource "aws_s3_bucket_lifecycle_configuration" "db_backups_lifecycle" {
  bucket = aws_s3_bucket.db_backups.id

  rule {
    id     = "transition_to_glacier"
    status = "Enabled"

    transition {
      days          = 30
      storage_class = "GLACIER"
    }

    transition {
      days          = 90
      storage_class = "DEEP_ARCHIVE"
    }

    expiration {
      days = 365
    }
  }
}

# Random String for Bucket Suffix
resource "random_string" "bucket_suffix" {
  length  = 8
  special = false
  upper   = false
}

# Secrets Manager for Database Credentials
resource "aws_secretsmanager_secret" "db_credentials" {
  name                    = "${var.environment}/database/credentials"
  description             = "Database credentials for PostgreSQL"
  kms_key_id             = aws_kms_key.db_key.arn
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "db_credentials_version" {
  secret_id     = aws_secretsmanager_secret.db_credentials.id
  secret_string = jsonencode({
    username = var.db_username
    password = var.db_password
    host     = aws_rds_cluster.primary.endpoint
    port     = 5432
    database = var.db_name
  })
}

# Parameter Store for Database Configuration
resource "aws_ssm_parameter" "connection_string" {
  name  = "/${var.environment}/database/connection_string"
  type  = "SecureString"
  value = "postgresql://${var.db_username}:${var.db_password}@${aws_rds_cluster.primary.endpoint}:5432/${var.db_name}"
  key_id = aws_kms_key.db_key.id
}

# CloudWatch Log Group for Database Logs
resource "aws_cloudwatch_log_group" "db_logs" {
  name              = "/aws/rds/instance/${var.environment}-postgres-cluster"
  retention_in_days = 30
  kms_key_id        = aws_kms_key.db_key.arn

  tags = {
    Environment = var.environment
  }
}