# S3 Backup Storage Configuration for Primary Region

# S3 Bucket for Database Backups
resource "aws_s3_bucket" "database_backups" {
  bucket = "${var.cluster_name}-database-backups-${random_string.bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-database-backups"
    Environment = var.environment
    BackupType = "database"
    Region = var.primary_region
  }
}

resource "random_string" "bucket_suffix" {
  length  = 8
  special = false
  upper   = false
}

# S3 Bucket Versioning
resource "aws_s3_bucket_versioning" "database_backups" {
  bucket = aws_s3_bucket.database_backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket Encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "database_backups" {
  bucket = aws_s3_bucket.database_backups.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_backup.arn
    }
  }
}

# S3 Bucket Lifecycle Configuration
resource "aws_s3_bucket_lifecycle_configuration" "database_backups" {
  bucket = aws_s3_bucket.database_backups.id

  rule {
    id     = "backup_retention_policy"
    status = "Enabled"

    filter {
      prefix = "incremental/"
    }

    expiration {
      days = var.backup_config.lifecycle_days_expiration[0] # 365 days for incremental
    }

    transitions {
      days          = var.backup_config.lifecycle_days_transition[0] # 30 days
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = var.backup_config.lifecycle_days_transition[1] # 90 days
      storage_class = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_config.lifecycle_days_expiration[0] # 365 days
    }
  }

  rule {
    id     = "full_backup_retention_policy"
    status = "Enabled"

    filter {
      prefix = "full/"
    }

    expiration {
      days = var.backup_config.lifecycle_days_expiration[1] # 2555 days for full backups
    }

    transitions {
      days          = var.backup_config.lifecycle_days_transition[0] # 30 days
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = var.backup_config.lifecycle_days_transition[1] # 90 days
      storage_class = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = var.backup_config.lifecycle_days_expiration[1] # 2555 days
    }
  }

  rule {
    id     = "transaction_logs_retention_policy"
    status = "Enabled"

    filter {
      prefix = "transaction-logs/"
    }

    expiration {
      days = 30
    }

    transitions {
      days          = 7
      storage_class = "GLACIER"
    }

    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }
}

# S3 Bucket Replication Configuration
resource "aws_s3_bucket_replication_configuration" "database_backups" {
  role   = aws_iam_role.s3_replication.arn

  rule {
    id     = "replicate_to_secondary_region"
    status = "Enabled"

    destination {
      bucket        = "arn:aws:s3:::${var.cluster_name}-database-backups-${random_string.bucket_suffix.result}-${var.secondary_region}"
      storage_class = "STANDARD_IA"
      replication_time {
        status = "Enabled"
        time {
          minutes = 15
        }
      }
      access_control_translation {
        owner = "Destination"
      }
      metrics {
        status = "Enabled"
        event_threshold {
          minutes = 15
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

# IAM Role for S3 Replication
data "aws_iam_policy_document" "s3_replication_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["s3.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "s3_replication" {
  name = "${var.cluster_name}-s3-replication-role"
  assume_role_policy = data.aws_iam_policy_document.s3_replication_assume_role.json
}

# S3 Replication Policy
data "aws_iam_policy_document" "s3_replication_policy" {
  statement {
    actions = [
      "s3:GetObjectVersionForReplication",
      "s3:GetObjectVersionAcl",
      "s3:GetObjectVersionTagging"
    ]
    resources = ["${aws_s3_bucket.database_backups.arn}/*"]
  }

  statement {
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
      "s3:GetBucketVersioning"
    ]
    resources = [aws_s3_bucket.database_backups.arn]
  }

  statement {
    actions = [
      "s3:ReplicateObject",
      "s3:ReplicateDelete",
      "s3:ReplicateTags"
    ]
    resources = ["${aws_s3_bucket.database_backups.arn}/*"]
  }
}

resource "aws_iam_policy" "s3_replication" {
  name   = "${var.cluster_name}-s3-replication-policy"
  policy = data.aws_iam_policy_document.s3_replication_policy.json
}

resource "aws_iam_role_policy_attachment" "s3_replication" {
  role       = aws_iam_role.s3_replication.name
  policy_arn = aws_iam_policy.s3_replication.arn
}

# S3 Bucket Public Access Block
resource "aws_s3_bucket_public_access_block" "database_backups" {
  bucket                  = aws_s3_bucket.database_backups.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 Bucket Logging
resource "aws_s3_bucket_logging" "database_backups" {
  bucket = aws_s3_bucket.database_backups.id

  target_bucket = aws_s3_bucket.s3_access_logs.id
  target_prefix = "logs/${aws_s3_bucket.database_backups.id}/"
}

# S3 Access Logs Bucket
resource "aws_s3_bucket" "s3_access_logs" {
  bucket = "${var.cluster_name}-s3-access-logs-${random_string.bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-s3-access-logs"
    Environment = var.environment
    Type = "access-logs"
  }
}

resource "aws_s3_bucket_public_access_block" "s3_access_logs" {
  bucket                  = aws_s3_bucket.s3_access_logs.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 Lifecycle Configuration for Access Logs
resource "aws_s3_bucket_lifecycle_configuration" "s3_access_logs" {
  bucket = aws_s3_bucket.s3_access_logs.id

  rule {
    id     = "access_logs_retention"
    status = "Enabled"

    expiration {
      days = 90
    }
  }
}

# Application Configuration Backups
resource "aws_s3_bucket" "config_backups" {
  bucket = "${var.cluster_name}-config-backups-${random_string.bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-config-backups"
    Environment = var.environment
    BackupType = "configuration"
    Region = var.primary_region
  }
}

resource "aws_s3_bucket_versioning" "config_backups" {
  bucket = aws_s3_bucket.config_backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "config_backups" {
  bucket = aws_s3_bucket.config_backups.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_backup.arn
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "config_backups" {
  bucket = aws_s3_bucket.config_backups.id

  rule {
    id     = "config_backup_retention"
    status = "Enabled"

    expiration {
      days = 2555 # 7 years for configuration backups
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
      noncurrent_days = 2555
    }
  }
}

# Infrastructure as Code Backups
resource "aws_s3_bucket" "iac_backups" {
  bucket = "${var.cluster_name}-iac-backups-${random_string.bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-iac-backups"
    Environment = var.environment
    BackupType = "infrastructure"
    Region = var.primary_region
  }
}

resource "aws_s3_bucket_versioning" "iac_backups" {
  bucket = aws_s3_bucket.iac_backups.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "iac_backups" {
  bucket = aws_s3_bucket.iac_backups.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_backup.arn
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "iac_backups" {
  bucket = aws_s3_bucket.iac_backups.id

  rule {
    id     = "iac_backup_retention"
    status = "Enabled"

    expiration {
      days = 2555 # 7 years for IaC backups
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
      noncurrent_days = 2555
    }
  }
}

# KMS Key for S3 Backups
resource "aws_kms_key" "s3_backup" {
  description             = "S3 backup encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-s3-backup-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "s3_backup" {
  name          = "alias/${var.cluster_name}-s3-backup"
  target_key_id = aws_kms_key.s3_backup.key_id
}

# S3 Bucket Notifications for Backup Monitoring
resource "aws_s3_bucket_notification" "database_backups" {
  bucket = aws_s3_bucket.database_backups.id

  lambda_function {
    lambda_function_arn = aws_lambda_function.backup_monitor.arn
    events             = ["s3:ObjectCreated:*"]
    filter_prefix      = "incremental/"
  }

  lambda_function {
    lambda_function_arn = aws_lambda_function.backup_monitor.arn
    events             = ["s3:ObjectCreated:*"]
    filter_prefix      = "full/"
  }

  lambda_function {
    lambda_function_arn = aws_lambda_function.backup_monitor.arn
    events             = ["s3:ObjectRemoved:*"]
    filter_prefix      = "incremental/"
  }
}

# CloudWatch Log Group for S3 Events
resource "aws_cloudwatch_log_group" "s3_backup_events" {
  name              = "/aws/s3/backup-events/${var.cluster_name}"
  retention_in_days = 90
  kms_key_id       = aws_kms_key.cloudwatch.arn
}

# Outputs
output "primary_region_outputs" {
  value = {
    vpc_id = module.vpc.vpc_id
    vpc_cidr = module.vpc.vpc_cidr_block
    private_subnet_ids = module.vpc.private_subnets
    public_subnet_ids = module.vpc.public_subnets
    database_subnet_ids = module.vpc.database_subnets
    eks_cluster_name = module.eks.cluster_name
    eks_cluster_endpoint = module.eks.cluster_endpoint
    eks_cluster_security_group_id = module.eks.cluster_security_group_id
    database_cluster_endpoint = aws_rds_cluster.primary.endpoint
    database_cluster_port = aws_rds_cluster.primary.port
    database_cluster_id = aws_rds_cluster.primary.cluster_identifier
    redis_replication_group_id = aws_elasticache_replication_group.redis.replication_group_id
    redis_primary_endpoint_address = aws_elasticache_replication_group.redis.primary_endpoint_address
    redis_port = aws_elasticache_replication_group.redis.port
    database_backup_bucket = aws_s3_bucket.database_backups.bucket
    config_backup_bucket = aws_s3_bucket.config_backups.bucket
    iac_backup_bucket = aws_s3_bucket.iac_backups.bucket
  }
}