# S3 Backup Bucket Configuration with versioning and cross-region replication

resource "aws_s3_bucket" "backup" {
  bucket = "${var.name_prefix}-backups"
  
  # Enable versioning
  versioning {
    enabled = true
    
    # MFA delete for protection against accidental deletion
    mfa_delete {
      enabled = true
      mfa = var.mfa_delete_enabled ? aws_iam_role.s3_replication.arn : null
    }
  }
  
  # Server-side encryption
  server_side_encryption_configuration {
    rule {
      apply_server_side_encryption_by_default {
        sse_algorithm     = "aws:kms"
        kms_master_key_id = var.kms_key_id
      }
    }
  }
  
  # Lifecycle rules
  lifecycle_rule {
    enabled = true
    id      = "transition-to-ia"
    
    transition {
      days          = var.transition_to_ia_days
      storage_class = "STANDARD_IA"
    }
    
    transition {
      days          = var.transition_to_glacier_days
      storage_class = "GLACIER"
    }
  }
  
  lifecycle_rule {
    enabled = true
    id      = "expire-old-backups"
    
    expiration {
      days = var.backup_retention_days
    }
    
    # Non-current version expiration
    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_days
    }
  }
  
  # CORS configuration
  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST", "DELETE"]
    allowed_origins = var.allowed_origins
    max_age         = 3600
  }
  
  # Logging
  logging {
    target_bucket = var.log_bucket_id
    target_prefix = "s3-access-logs/${var.name_prefix}-backups/"
  }
  
  tags = merge(var.tags, {
    Name        = "${var.name_prefix}-backups"
    Purpose     = "backup-storage"
    Environment = var.environment
  })
}

# S3 Bucket Public Access Block
resource "aws_s3_bucket_public_access_block" "backup" {
  bucket = aws_s3_bucket.backup.id
  
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 Bucket Policy
resource "aws_s3_bucket_policy" "backup" {
  bucket = aws_s3_bucket.backup.id
  
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "DenyUnencryptedUploads"
        Effect = "Deny"
        Principal = "*"
        Action   = "s3:PutObject"
        Resource = "${aws_s3_bucket.backup.arn}/*"
        Condition = {
          StringNotEquals = {
            "s3:x-amz-server-side-encryption" = "aws:kms"
          }
        }
      },
      {
        Sid    = "DenyIncorrectKMSKey"
        Effect = "Deny"
        Principal = "*"
        Action   = "s3:PutObject"
        Resource = "${aws_s3_bucket.backup.arn}/*"
        Condition = {
          StringNotEquals = {
            "s3:x-amz-server-side-encryption-aws-kms-key-id" = var.kms_key_id
          }
        }
      },
      {
        Sid    = "DenyNonSSLRequests"
        Effect = "Deny"
        Principal = "*"
        Action   = "s3:*"
        Resource = ["${aws_s3_bucket.backup.arn}", "${aws_s3_bucket.backup.arn}/*"]
        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      }
    ]
  })
}

# Cross-Region Replication Configuration
resource "aws_s3_bucket_replication_configuration" "backup" {
  count = var.enable_replication ? 1 : 0
  
  bucket = aws_s3_bucket.backup.id
  role   = aws_iam_role.s3_replication.arn
  
  rule {
    id     = "replicate-all-backups"
    status = "Enabled"
    priority = 1
    
    # Filter - replicate all objects
    filter {
      prefix = ""
    }
    
    destination {
      bucket        = var.secondary_bucket_arn
      storage_class = "STANDARD_IA"
      
      # Use KMS encryption in destination region
      encryption_configuration {
        replica_kms_key_id = var.secondary_kms_key_id
      }
      
      # Replication time control
      replication_time {
        enabled = true
        time {
          minutes = var.replication_time_minutes
        }
      }
      
      # Metrics for replication
      metrics {
        enabled = true
        status  = "Enabled"
      }
    }
  }
}

# IAM Role for S3 Replication
resource "aws_iam_role" "s3_replication" {
  name = "${var.name_prefix}-s3-replication-role"
  
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "s3.amazonaws.com"
        }
      }
    ]
  })
}

# IAM Policy for S3 Replication
resource "aws_iam_policy" "s3_replication" {
  name = "${var.name_prefix}-s3-replication-policy"
  
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:GetReplicationConfiguration",
          "s3:ListBucket"
        ]
        Resource = aws_s3_bucket.backup.arn
      },
      {
        Effect = "Allow"
        Action = [
          "s3:GetObjectVersionForReplication",
          "s3:GetObjectVersionAcl",
          "s3:GetObjectVersionTagging"
        ]
        Resource = "${aws_s3_bucket.backup.arn}/*"
      },
      {
        Effect = "Allow"
        Action = [
          "s3:ReplicateObject",
          "s3:ReplicateDelete",
          "s3:ReplicateTags"
        ]
        Resource = "${var.secondary_bucket_arn}/*"
      },
      {
        Effect = "Allow"
        Action = [
          "kms:Encrypt",
          "kms:Decrypt",
          "kms:GenerateDataKey"
        ]
        Resource = var.kms_key_id
      },
      {
        Effect = "Allow"
        Action = [
          "kms:Encrypt",
          "kms:Decrypt",
          "kms:GenerateDataKey"
        ]
        Resource = var.secondary_kms_key_id
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "s3_replication" {
  role       = aws_iam_role.s3_replication.name
  policy_arn = aws_iam_policy.s3_replication.arn
}

# S3 Inventory Configuration
resource "aws_s3_bucket_inventory" "backup" {
  bucket = aws_s3_bucket.backup.id
  name   = "${var.name_prefix}-backup-inventory"
  
  included_object_versions = "All"
  
  filter {
    prefix = ""
  }
  
  destination {
    s3_bucket_destination {
      bucket     = var.inventory_bucket_arn
      format     = "Parquet"
      prefix     = "inventory/${var.name_prefix}-backups/"
      
      encryption {
        sse_s3_enabled = true
      }
    }
  }
  
  schedule {
    frequency = "Weekly"
  }
}

# S3 Analytics Configuration
resource "aws_s3_bucket_analytics_configuration" "backup" {
  bucket = aws_s3_bucket.backup.id
  name   = "${var.name_prefix}-backup-analytics"
  
  filter {
    prefix = ""
  }
  
  export {
    destination {
      s3_bucket_destination {
        bucket     = var.inventory_bucket_arn
        format     = "CSV"
        prefix     = "analytics/${var.name_prefix}-backups/"
      }
    }
  }
}

# Outputs
output "bucket_id" {
  value = aws_s3_bucket.backup.id
}

output "bucket_arn" {
  value = aws_s3_bucket.backup.arn
}

output "bucket_name" {
  value = aws_s3_bucket.backup.bucket
}

output "replication_role_arn" {
  value = aws_iam_role.s3_replication.arn
}

# Variables
variable "name_prefix" {
  description = "Resource name prefix"
  type        = string
}

variable "environment" {
  description = "Environment name"
  type        = string
}

variable "tags" {
  description = "Common tags"
  type        = map(string)
  default     = {}
}

variable "kms_key_id" {
  description = "KMS key ID for encryption"
  type        = string
}

variable "mfa_delete_enabled" {
  description = "Enable MFA delete"
  type        = bool
  default     = true
}

variable "backup_retention_days" {
  description = "Backup retention period in days"
  type        = number
  default     = 365
}

variable "transition_to_ia_days" {
  description = "Days before transitioning to Standard-IA"
  type        = number
  default     = 30
}

variable "transition_to_glacier_days" {
  description = "Days before transitioning to Glacier"
  type        = number
  default     = 90
}

variable "allowed_origins" {
  description = "Allowed CORS origins"
  type        = list(string)
  default     = ["https://parts-finder.com"]
}

variable "log_bucket_id" {
  description = "S3 bucket ID for access logs"
  type        = string
}

variable "enable_replication" {
  description = "Enable cross-region replication"
  type        = bool
  default     = true
}

variable "secondary_bucket_arn" {
  description = "ARN of secondary region bucket"
  type        = string
  default     = ""
}

variable "secondary_kms_key_id" {
  description = "KMS key ID in secondary region"
  type        = string
}

variable "replication_time_minutes" {
  description = "Replication time in minutes"
  type        = number
  default     = 15
}

variable "inventory_bucket_arn" {
  description = "ARN of bucket for inventory and analytics"
  type        = string
  default     = ""
}
