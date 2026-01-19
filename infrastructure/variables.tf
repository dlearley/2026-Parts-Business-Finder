# Infrastructure Variables

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "vpc_cidr" {
  description = "VPC CIDR block"
  type        = string
  default     = "10.0.0.0/16"
}

variable "db_subnet_1_cidr" {
  description = "CIDR block for database subnet 1"
  type        = string
  default     = "10.0.1.0/24"
}

variable "db_subnet_2_cidr" {
  description = "CIDR block for database subnet 2"
  type        = string
  default     = "10.0.2.0/24"
}

variable "admin_cidr" {
  description = "CIDR block for admin access"
  type        = string
  default     = "0.0.0.0/0"
}

variable "db_name" {
  description = "Database name"
  type        = string
  default     = "application_db"
}

variable "db_username" {
  description = "Database username"
  type        = string
  default     = "admin"
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "db_instance_class" {
  description = "Database instance class"
  type        = string
  default     = "db.r5.large"
}

variable "read_replica_count" {
  description = "Number of read replicas"
  type        = number
  default     = 2
}

# Backup Configuration
variable "backup_retention_period" {
  description = "Number of days to retain automatic backups"
  type        = number
  default     = 30
}

variable "preferred_backup_window" {
  description = "Backup window in UTC format (hh24:mi-hh24:mi)"
  type        = string
  default     = "03:00-04:00"
}

variable "maintenance_window" {
  description = "Maintenance window in UTC format (dow:hh24:mi-dow:hh24:mi)"
  type        = string
  default     = "sun:05:00-sun:08:00"
}

# Performance Configuration
variable "db_parameter_group_family" {
  description = "Database parameter group family"
  type        = string
  default     = "aurora-postgresql15"
}

variable "db_instance_allocated_storage" {
  description = "Allocated storage in GB"
  type        = number
  default     = 100
}

variable "db_max_connections" {
  description = "Maximum database connections"
  type        = number
  default     = 500
}

variable "db_shared_buffers" {
  description = "Shared buffers for PostgreSQL"
  type        = string
  default     = "2GB"
}

variable "db_work_mem" {
  description = "Work memory for PostgreSQL"
  type        = string
  default     = "64MB"
}

# High Availability Configuration
variable "availability_zones" {
  description = "List of availability zones for deployment"
  type        = list(string)
  default     = ["us-east-1a", "us-east-1b"]
}

variable "auto_minor_version_upgrade" {
  description = "Enable automatic minor version upgrades"
  type        = bool
  default     = true
}

variable "publicly_accessible" {
  description = "Make database publicly accessible"
  type        = bool
  default     = false
}

# Replication Configuration
variable "replica_minimization_lag" {
  description = "Minimum replication lag for replica promotion (seconds)"
  type        = number
  default     = 1
}

variable "synchronous_replication_enabled" {
  description = "Enable synchronous replication for highest durability"
  type        = bool
  default     = false
}

# Storage Configuration
variable "storage_type" {
  description = "Type of storage device"
  type        = string
  default     = "gp3"
}

variable "storage_encrypted" {
  description = "Enable storage encryption"
  type        = bool
  default     = true
}

variable "backup_encryption_enabled" {
  description = "Enable backup encryption"
  type        = bool
  default     = true
}

# Monitoring Configuration
variable "monitoring_interval" {
  description = "Monitoring interval in seconds"
  type        = number
  default     = 60
}

variable "enable_cloudwatch_logs_exports" {
  description = "Enable CloudWatch logs export"
  type        = list(string)
  default     = ["postgresql"]
}

# Connection Pooling Configuration
variable "max_connections_pool" {
  description = "Maximum number of connections in pool"
  type        = number
  default     = 100
}

variable "connection_pool_mode" {
  description = "Connection pool mode"
  type        = string
  default     = "session"
}

# Data Retention Configuration
variable "data_retention_days" {
  description = "Number of days to retain data"
  type        = map(number)
  default = {
    daily  = 7
    weekly = 4
    monthly = 12
    yearly = 7
  }
}

variable "archive_retention_days" {
  description = "Number of days to retain archived data"
  type        = number
  default     = 90
}

# Disaster Recovery Configuration
variable "enable_cross_region_replication" {
  description = "Enable cross-region replication for DR"
  type        = bool
  default     = true
}

variable "dr_region" {
  description = "Disaster recovery region"
  type        = string
  default     = "us-west-2"
}

variable "recovery_time_objective_minutes" {
  description = "Recovery Time Objective in minutes"
  type        = number
  default     = 5
}

variable "recovery_point_objective_minutes" {
  description = "Recovery Point Objective in minutes"
  type        = number
  default     = 1
}