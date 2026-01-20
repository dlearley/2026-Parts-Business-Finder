# RDS Module for PostgreSQL with Multi-AZ and backups

locals {
  instance_name = "${var.name_prefix}-db"
  instance_class = var.instance_class
}

resource "aws_db_subnet_group" "main" {
  name       = "${var.name_prefix}-db-subnet-group"
  subnet_ids = var.subnet_ids
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-db-subnet-group"
  })
}

resource "aws_db_parameter_group" "main" {
  name   = "${var.name_prefix}-db-pg"
  family = "postgres15"
  
  # Custom parameters for backup and recovery
  parameter {
    name  = "wal_keep_size"
    value = "128"
  }
  
  parameter {
    name  = "max_wal_senders"
    value = "10"
  }
  
  parameter {
    name  = "archive_mode"
    value = "on"
  }
  
  parameter {
    name  = "archive_command"
    value = "/usr/bin/aws s3 cp %p s3://${var.s3_backup_bucket}/wal/%f && echo > /dev/null"
  }
  
  parameter {
    name  = "log_connections"
    value = "1"
  }
  
  parameter {
    name  = "log_disconnections"
    value = "1"
  }
  
  parameter {
    name  = "log_lock_waits"
    value = "1"
  }
  
  parameter {
    name  = "log_min_duration_statement"
    value = "1000"
  }
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-db-parameter-group"
  })
}

resource "aws_db_instance" "primary" {
  identifier        = local.instance_name
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = local.instance_class
  allocated_storage = var.allocated_storage
  max_allocated_storage = var.max_allocated_storage
  
  # Storage
  storage_type          = "gp3"
  iops                  = var.iops
  throughput            = var.throughput
  
  # Credentials
  username              = "db_admin"
  password              = var.db_password
  manage_master_user_password = var.manage_master_password
  
  # Networking
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = var.security_group_ids
  
  # Backup
  backup_retention_period = var.backup_retention_period
  backup_window          = var.backup_window
  preferred_backup_window = var.preferred_backup_window
  
  # Maintenance
  auto_minor_version_upgrade = var.auto_minor_version_upgrade
  maintenance_window         = var.maintenance_window
  
  # Multi-AZ
  multi_az = var.multi_az
  
  # Encryption
  storage_encrypted = true
  kms_key_id        = var.kms_key_id
  
  # Performance
  performance_insights_enabled          = var.performance_insights_enabled
  performance_insights_retention_period = var.performance_insights_retention
  monitoring_interval                   = var.monitoring_interval
  monitoring_role_arn                   = var.enable_enhanced_monitoring ? aws_iam_role.rds_monitoring.arn : null
  
  # Deletion protection
  deletion_protection = var.deletion_protection
  
  # Copy tags to snapshots
  copy_tags_to_snapshot = true
  
  # Final snapshot
  skip_final_snapshot = false
  final_snapshot_identifier = "${local.instance_name}-final-snapshot-${formatdate("YYYYMMDD", timestamp())}"
  
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-db-primary"
    Role = "primary"
  })
}

resource "aws_db_instance" "cross_region_read_replica" {
  count = var.enable_cross_region_replica ? 1 : 0
  
  identifier        = "${local.instance_name}-replica-${var.secondary_region}"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = var.replica_instance_class
  
  # Source
  source_db_instance_identifier = aws_db_instance.primary.arn
  replica_mode                 = "mounted"  # Read replica only, no writes
  
  # Networking (in secondary region)
  db_subnet_group_name   = aws_db_subnet_group.main.name  # Will use secondary region subnets
  vpc_security_group_ids = var.security_group_ids
  
  # Encryption
  storage_encrypted = true
  kms_key_id        = var.secondary_kms_key_id
  
  # Backup - disabled for replicas
  backup_retention_period = 0
  
  # Performance insights
  performance_insights_enabled          = var.performance_insights_enabled
  performance_insights_retention_period = var.performance_insights_retention
  
  # Deletion protection
  deletion_protection = false
  
  # Tags
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-db-cross-region-replica"
    Role = "cross-region-replica"
  })
  
  # Provider for secondary region
  provider = aws.secondary
}

resource "aws_db_instance" "read_replica" {
  count = var.read_replica_count
  
  identifier        = "${local.instance_name}-ro-${count.index}"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = var.replica_instance_class
  
  # Source
  source_db_instance_identifier = aws_db_instance.primary.arn
  
  # Networking
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = var.security_group_ids
  
  # Encryption
  storage_encrypted = true
  kms_key_id        = var.kms_key_id
  
  # Backup - disabled for replicas
  backup_retention_period = 0
  
  # Performance insights
  performance_insights_enabled          = var.performance_insights_enabled
  performance_insights_retention_period = var.performance_insights_retention
  
  # Deletion protection
  deletion_protection = false
  
  # Tags
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-db-read-replica-${count.index}"
    Role = "read-replica"
  })
}

# IAM Role for Enhanced Monitoring
resource "aws_iam_role" "rds_monitoring" {
  count = var.enable_enhanced_monitoring ? 1 : 0
  
  name = "${var.name_prefix}-rds-monitoring-role"
  
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "monitoring.rds.amazonaws.com"
        }
      }
    ]
  })
  
  tags = var.tags
}

resource "aws_iam_role_policy_attachment" "rds_monitoring" {
  count = var.enable_enhanced_monitoring ? 1 : 0
  
  role       = aws_iam_role.rds_monitoring[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
}

# Event Subscription for backup events
resource "aws_db_event_subscription" "backup_events" {
  name      = "${var.name_prefix}-backup-events"
  sns_topic = var.sns_topic_arn
  
  source_type = "db-instance"
  source_ids  = [aws_db_instance.primary.id]
  
  event_categories = [
    "backup",
    "failover",
    "low storage",
    "maintenance",
    "notification"
  ]
  
  enabled = true
  
  tags = var.tags
}

# Outputs
output "primary_endpoint" {
  value       = aws_db_instance.primary.endpoint
  description = "Primary database endpoint"
  sensitive   = true
}

output "primary_arn" {
  value = aws_db_instance.primary.arn
}

output "reader_endpoint" {
  value       = aws_db_instance.primary.reader_endpoint
  description = "Reader endpoint for read replicas"
  sensitive   = true
}

output "instance_id" {
  value = aws_db_instance.primary.id
}

output "instance_arn" {
  value = aws_db_instance.primary.arn
}

output "security_group_id" {
  value = var.security_group_ids[0]
}

output "subnet_group_name" {
  value = aws_db_subnet_group.main.name
}

output "replica_arns" {
  value = [for r in aws_db_instance.read_replica : r.arn]
}

output "cross_region_replica_arn" {
  value = length(aws_db_instance.cross_region_read_replica) > 0 ? aws_db_instance.cross_region_read_replica[0].arn : null
}

# Variables
variable "name_prefix" {
  description = "Resource name prefix"
  type        = string
}

variable "tags" {
  description = "Common tags"
  type        = map(string)
  default     = {}
}

variable "subnet_ids" {
  description = "List of subnet IDs"
  type        = list(string)
}

variable "security_group_ids" {
  description = "List of security group IDs"
  type        = list(string)
}

variable "instance_class" {
  description = "DB instance class"
  type        = string
  default     = "db.r6g.2xlarge"
}

variable "allocated_storage" {
  description = "Allocated storage in GB"
  type        = number
  default     = 500
}

variable "max_allocated_storage" {
  description = "Max allocated storage in GB"
  type        = number
  default     = 1000
}

variable "iops" {
  description = "IOPS for gp3 storage"
  type        = number
  default     = 3000
}

variable "throughput" {
  description = "Throughput for gp3 storage in MB/s"
  type        = number
  default     = 125
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "manage_master_password" {
  description = "Use AWS managed master password"
  type        = bool
  default     = true
}

variable "backup_retention_period" {
  description = "Backup retention period in days"
  type        = number
  default     = 30
}

variable "backup_window" {
  description = "Preferred backup window"
  type        = string
  default     = "02:00-03:00"
}

variable "preferred_backup_window" {
  description = "Preferred backup window"
  type        = string
  default     = "02:00-03:00"
}

variable "auto_minor_version_upgrade" {
  description = "Enable auto minor version upgrade"
  type        = bool
  default     = true
}

variable "maintenance_window" {
  description = "Preferred maintenance window"
  type        = string
  default     = "sun:06:00-sun:07:00"
}

variable "multi_az" {
  description = "Enable Multi-AZ deployment"
  type        = bool
  default     = true
}

variable "kms_key_id" {
  description = "KMS key ID for encryption"
  type        = string
}

variable "performance_insights_enabled" {
  description = "Enable Performance Insights"
  type        = bool
  default     = true
}

variable "performance_insights_retention" {
  description = "Performance Insights retention period in days"
  type        = number
  default     = 731
}

variable "monitoring_interval" {
  description = "Monitoring interval in seconds"
  type        = number
  default     = 60
}

variable "enable_enhanced_monitoring" {
  description = "Enable enhanced monitoring"
  type        = bool
  default     = true
}

variable "deletion_protection" {
  description = "Enable deletion protection"
  type        = bool
  default     = true
}

variable "enable_cross_region_replica" {
  description = "Enable cross-region read replica"
  type        = bool
  default     = true
}

variable "secondary_region" {
  description = "Secondary region for cross-region replica"
  type        = string
  default     = "us-west-2"
}

variable "secondary_kms_key_id" {
  description = "KMS key ID in secondary region"
  type        = string
}

variable "replica_instance_class" {
  description = "Read replica instance class"
  type        = string
  default     = "db.r6g.xlarge"
}

variable "read_replica_count" {
  description = "Number of read replicas"
  type        = number
  default     = 0
}

variable "sns_topic_arn" {
  description = "SNS topic ARN for events"
  type        = string
}
