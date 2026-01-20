# AWS Backup Vault Configuration

resource "aws_backup_vault" "main" {
  name        = "${var.name_prefix}-backup-vault"
  kms_key_arn = var.kms_key_arn
  
  # Access policy
  access_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "backup.amazonaws.com"
        }
        Action   = [
          "backup:DescribeBackupVault",
          "backup:DeleteBackupVault",
          "backup:PutBackupVaultAccessPolicy",
          "backup:DeleteBackupVaultAccessPolicy",
          "backup:GetBackupVaultAccessPolicy",
          "backup:GetBackupVaultNotifications",
          "backup:SetBackupVaultNotifications",
          "backup:StartBackupJob",
          "backup:StartRestoreJob",
          "backup:ListBackupJobs",
          "backup:ListRecoveryPointsByBackupVault",
          "backup:ListBackupVaults",
          "backup:DescribeRecoveryPoint",
          "backup:DescribeBackupJob"
        ]
        Resource = "*"
        Condition = {
          StringEquals = {
            "aws:SourceAccount" : var.aws_account_id
          }
        }
      },
      {
        Sid    = "AllowAccountAccess"
        Effect = "Allow"
        Principal = {
          AWS = "arn:aws:iam::${var.aws_account_id}:root"
        }
        Action   = [
          "backup:DescribeBackupVault",
          "backup:ListRecoveryPoints",
          "backup:GetRecoveryPointMetadata",
          "backup:GetRecoveryPointRestoreMetadata",
          "backup:DeleteRecoveryPoint"
        ]
        Resource = "*"
      }
    ]
  })
  
  # Notifications
  notifications {
    backup_vault_events = [
      "BACKUP_JOB_STARTED",
      "BACKUP_JOB_COMPLETED",
      "BACKUP_JOB_FAILED",
      "RESTORE_JOB_STARTED",
      "RESTORE_JOB_COMPLETED",
      "RESTORE_JOB_FAILED",
      "COPY_JOB_STARTED",
      "COPY_JOB_COMPLETED",
      "COPY_JOB_FAILED"
    ]
    
    sns_topic_arn = var.sns_topic_arn
  }
  
  tags = merge(var.tags, {
    Name        = "${var.name_prefix}-backup-vault"
    Purpose     = "backup-vault"
  })
}

# Backup Plan - Daily Full Backup
resource "aws_backup_plan" "daily_full_backup" {
  name = "${var.name_prefix}-daily-backup-plan"
  
  rule {
    name             = "daily-full-backup"
    target_vault_name = aws_backup_vault.main.name
    schedule         = var.backup_schedule
  
    start_window = var.start_window_minutes
    completion_window = var.completion_window_minutes
  
    lifecycle {
      delete_after_days = var.backup_retention_days
    }
  
    copy_action {
      destination_vault_arn = var.cross_region_vault_arn
      lifecycle {
        delete_after_days = var.cross_region_retention_days
      }
    }
  }
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-backup-plan"
  })
}

# Backup Plan - Hourly Transaction Log Backup
resource "aws_backup_plan" "hourly_backup" {
  count = var.enable_hourly_backup ? 1 : 0
  
  name = "${var.name_prefix}-hourly-backup-plan"
  
  rule {
    name             = "hourly-backup"
    target_vault_name = aws_backup_vault.main.name
    schedule         = "cron(0 * * * ? *)"  # Every hour
  
    start_window = 60
    completion_window = 180
  
    lifecycle {
      delete_after_days = 7  # Short retention for frequent backups
    }
  
    backup_options {
      windows_vss = false
    }
  }
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-hourly-backup-plan"
  })
}

# Backup Selection - Select RDS
resource "aws_backup_selection" "rds_selection" {
  name = "${var.name_prefix}-rds-backup-selection"
  plan_id = aws_backup_plan.daily_full_backup.id
  
  selection_tag {
    type  = "STRINGEQUALS"
    key   = "Backup"
    value = "required"
  }
  
  resources = [
    var.rds_instance_arn
  ]
}

# Backup Selection - Select Specific Resources
resource "aws_backup_selection" "all_resources" {
  name = "${var.name_prefix}-all-backup-selection"
  plan_id = aws_backup_plan.daily_full_backup.id
  
  # Select all resources with backup tag
  selection_tag {
    type  = "STRINGEQUALS"
    key   = "Backup"
    value = "required"
  }
}

# AWS Backup Report Plan
resource "aws_backup_report_plan" "backup_report" {
  name = "${var.name_prefix}-backup-report"
  
  report_delivery_channel {
    formats {
      format = "JSON"
    }
    s3_bucket_arn = var.report_bucket_arn
    s3_key_prefix = "reports/${var.name_prefix}/"
  }
  
  report_setting {
    report_template = "BACKUP_JOB_SUMMARY"
    
    # Include these fields in the report
    include {
      field = "BACKUP_JOB_ID"
      field = "RESOURCE_ID"
      field = "BACKUP_SIZE"
      field = "STATUS"
      field = "START_TIME"
      field = "END_TIME"
      field = "DURATION"
    }
  }
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-backup-report"
  })
}

# Outputs
output "vault_arn" {
  value = aws_backup_vault.main.arn
}

output "vault_name" {
  value = aws_backup_vault.main.name
}

output "daily_plan_id" {
  value = aws_backup_plan.daily_full_backup.id
}

output "daily_plan_arn" {
  value = aws_backup_plan.daily_full_backup.arn
}

output "hourly_plan_id" {
  value = length(aws_backup_plan.hourly_backup) > 0 ? aws_backup_plan.hourly_backup[0].id : null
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

variable "kms_key_arn" {
  description = "KMS key ARN for vault encryption"
  type        = string
}

variable "sns_topic_arn" {
  description = "SNS topic ARN for notifications"
  type        = string
}

variable "aws_account_id" {
  description = "AWS account ID"
  type        = string
}

variable "backup_schedule" {
  description = "Backup schedule (cron expression)"
  type        = string
  default     = "cron(0 5 ? * * *)"  # Daily at 5 AM UTC
}

variable "start_window_minutes" {
  description = "Start window in minutes"
  type        = number
  default     = 60
}

variable "completion_window_minutes" {
  description = "Completion window in minutes"
  type        = number
  default     = 180
}

variable "backup_retention_days" {
  description = "Backup retention period in days"
  type        = number
  default     = 30
}

variable "enable_hourly_backup" {
  description = "Enable hourly backup plan"
  type        = bool
  default     = false
}

variable "cross_region_vault_arn" {
  description = "ARN of cross-region backup vault"
  type        = string
  default     = ""
}

variable "cross_region_retention_days" {
  description = "Cross-region backup retention in days"
  type        = number
  default     = 90
}

variable "rds_instance_arn" {
  description = "ARN of RDS instance to backup"
  type        = string
  default     = ""
}

variable "report_bucket_arn" {
  description = "ARN of S3 bucket for reports"
  type        = string
}
