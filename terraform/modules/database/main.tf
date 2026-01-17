locals {
  name_prefix       = "parts-finder-${var.environment}"
  is_production     = var.environment == "production"
  multi_az_effective = coalesce(var.multi_az, local.is_production)
  replica_effective  = coalesce(var.enable_read_replica, local.is_production)
  deletion_protection_effective = coalesce(var.deletion_protection, local.is_production)

  backup_retention_period = local.is_production ? 30 : 7

  allocated_storage_bytes = var.allocated_storage_gb * 1024 * 1024 * 1024
  low_storage_threshold   = floor(local.allocated_storage_bytes * 0.10)
}

resource "aws_kms_key" "rds" {
  description             = "RDS encryption key (${local.name_prefix})"
  deletion_window_in_days = 30
  enable_key_rotation     = true

  tags = var.tags
}

resource "aws_db_subnet_group" "this" {
  name       = "${local.name_prefix}-db-subnets"
  subnet_ids = var.db_subnet_ids

  tags = merge(var.tags, {
    Name = "${local.name_prefix}-db-subnet-group"
  })
}

resource "aws_db_parameter_group" "this" {
  name   = "${local.name_prefix}-postgres16"
  family = "postgres16"

  parameter {
    name  = "max_connections"
    value = "100"
  }

  parameter {
    name  = "shared_buffers"
    value = "262144"
  }

  parameter {
    name  = "effective_cache_size"
    value = "2097152"
  }

  parameter {
    name  = "maintenance_work_mem"
    value = "65536"
  }

  parameter {
    name  = "checkpoint_completion_target"
    value = "0.9"
  }

  parameter {
    name  = "wal_buffers"
    value = "16384"
  }

  parameter {
    name  = "default_statistics_target"
    value = "100"
  }

  parameter {
    name  = "random_page_cost"
    value = "1.1"
  }

  parameter {
    name  = "effective_io_concurrency"
    value = "200"
  }

  parameter {
    name  = "work_mem"
    value = "2621"
  }

  parameter {
    name  = "min_wal_size"
    value = "2048"
  }

  parameter {
    name  = "max_wal_size"
    value = "8192"
  }

  parameter {
    name  = "max_worker_processes"
    value = "4"
  }

  parameter {
    name  = "max_parallel_workers_per_gather"
    value = "2"
  }

  parameter {
    name  = "max_parallel_workers"
    value = "4"
  }

  parameter {
    name  = "max_parallel_maintenance_workers"
    value = "2"
  }

  tags = var.tags
}

resource "aws_iam_role" "enhanced_monitoring" {
  name = "${local.name_prefix}-rds-enhanced-monitoring"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "monitoring.rds.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })

  tags = var.tags
}

resource "aws_iam_role_policy_attachment" "enhanced_monitoring" {
  role       = aws_iam_role.enhanced_monitoring.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
}

resource "aws_security_group" "db" {
  count = var.security_group_id == null ? 1 : 0

  name        = "${local.name_prefix}-db"
  description = "DB security group"
  vpc_id      = var.vpc_id

  ingress {
    description     = "Postgres from Kubernetes"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.kubernetes_nodes_security_group_id]
  }

  egress = []

  tags = merge(var.tags, {
    Name = "${local.name_prefix}-db-sg"
  })
}

locals {
  db_security_group_id = coalesce(var.security_group_id, try(aws_security_group.db[0].id, null))
}

resource "aws_db_instance" "primary" {
  identifier = "${local.name_prefix}-db"

  engine         = "postgres"
  engine_version = var.engine_version

  instance_class = var.instance_class
  multi_az       = local.multi_az_effective

  allocated_storage    = var.allocated_storage_gb
  storage_type         = "gp3"
  iops                 = 3000
  storage_throughput   = 125
  storage_encrypted    = true
  kms_key_id           = aws_kms_key.rds.arn

  db_name  = var.database_name
  username = var.username

  manage_master_user_password   = true
  master_user_secret_kms_key_id = aws_kms_key.rds.arn

  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [local.db_security_group_id]

  parameter_group_name = aws_db_parameter_group.this.name

  backup_retention_period = local.backup_retention_period
  backup_window           = "03:00-04:00"
  maintenance_window      = "sun:04:00-sun:05:00"

  monitoring_interval = 60
  monitoring_role_arn = aws_iam_role.enhanced_monitoring.arn

  performance_insights_enabled = true

  deletion_protection = local.deletion_protection_effective

  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]

  skip_final_snapshot = true

  tags = var.tags

  depends_on = [aws_iam_role_policy_attachment.enhanced_monitoring]
}

resource "aws_db_instance" "replica" {
  count = local.replica_effective ? 1 : 0

  identifier = "${local.name_prefix}-db-replica"

  replicate_source_db = aws_db_instance.primary.identifier

  instance_class = var.instance_class

  publicly_accessible = false

  monitoring_interval = 60
  monitoring_role_arn = aws_iam_role.enhanced_monitoring.arn

  performance_insights_enabled = true

  skip_final_snapshot = true

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "cpu_high" {
  alarm_name          = "${local.name_prefix}-rds-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 80

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.primary.id
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "low_storage" {
  alarm_name          = "${local.name_prefix}-rds-low-storage"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 1
  metric_name         = "FreeStorageSpace"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = local.low_storage_threshold

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.primary.id
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "connections_high" {
  alarm_name          = "${local.name_prefix}-rds-connections-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "DatabaseConnections"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 80

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.primary.id
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "replication_lag" {
  count = local.replica_effective ? 1 : 0

  alarm_name          = "${local.name_prefix}-rds-replication-lag"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "ReplicaLag"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 10

  dimensions = {
    DBInstanceIdentifier = aws_db_instance.replica[0].id
  }

  tags = var.tags
}
