# Monitoring Infrastructure Terraform Configuration

# Provider Configuration
terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.0"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.0"
    }
    prometheus = {
      source  = "prometheus-community/prometheus"
      version = "~> 0.1.0"
    }
  }
}

provider "aws" {
  region = var.monitoring_region
  
  default_tags {
    tags = {
      Environment = var.environment
      Region      = var.monitoring_region
      Project     = "BC-DR-Implementation"
      Component   = "monitoring"
      ManagedBy   = "Terraform"
    }
  }
}

provider "kubernetes" {
  host                   = data.aws_eks_cluster.monitoring.endpoint
  token                  = data.aws_eks_cluster_auth.monitoring.token
  cluster_ca_certificate = base64decode(data.aws_eks_cluster.monitoring.certificate_authority[0].data)
}

provider "helm" {
  kubernetes {
    host                   = data.aws_eks_cluster.monitoring.endpoint
    token                  = data.aws_eks_cluster_auth.monitoring.token
    cluster_ca_certificate = base64decode(data.aws_eks_cluster.monitoring.certificate_authority[0].data)
  }
}

# Variables
variable "environment" {
  description = "Environment name"
  type        = string
  default     = "production"
}

variable "monitoring_region" {
  description = "Monitoring region"
  type        = string
  default     = "us-east-1"
}

variable "cluster_name" {
  description = "Monitoring cluster name"
  type        = string
  default     = "bc-dr-monitoring"
}

# Data sources
data "aws_eks_cluster" "monitoring" {
  name = var.cluster_name
}

data "aws_eks_cluster_auth" "monitoring" {
  name = var.cluster_name
}

data "terraform_remote_state" "primary" {
  backend = "s3"
  config = {
    bucket = "bc-dr-terraform-state"
    key    = "primary-region/terraform.tfstate"
    region = var.monitoring_region
  }
}

data "terraform_remote_state" "secondary" {
  backend = "s3"
  config = {
    bucket = "bc-dr-terraform-state"
    key    = "secondary-region/terraform.tfstate"
    region = "us-west-2"
  }
}

data "terraform_remote_state" "tertiary" {
  backend = "s3"
  config = {
    bucket = "bc-dr-terraform-state"
    key    = "tertiary-backup-region/terraform.tfstate"
    region = "eu-west-1"
  }
}

# CloudWatch Monitoring for BC/DR
resource "aws_cloudwatch_metric_alarm" "backup_failure_alert" {
  alarm_name          = "${var.cluster_name}-backup-failure"
  alarm_description   = "Alert when backup fails"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 1
  metric_name         = "BackupFailureCount"
  namespace           = "AWS/Backup"
  period              = 300
  statistic           = "Sum"
  threshold           = 0
  alarm_actions       = [aws_sns_topic.backup_alerts.arn]
  ok_actions          = [aws_sns_topic.backup_alerts.arn]

  dimensions = {
    ResourceArn = data.terraform_remote_state.primary.outputs.database_backup_bucket
  }

  tags = {
    Environment = var.environment
    AlertType   = "backup"
    Severity    = "high"
  }
}

resource "aws_cloudwatch_metric_alarm" "replication_lag_alert" {
  alarm_name          = "${var.cluster_name}-replication-lag"
  alarm_description   = "Alert when database replication lag is too high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 2
  metric_name         = "ReplicaLag"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 1.0  # 1 second
  alarm_actions       = [aws_sns_topic.database_alerts.arn]
  ok_actions          = [aws_sns_topic.database_alerts.arn]

  dimensions = {
    DBInstanceIdentifier = data.terraform_remote_state.secondary.outputs.database_standby_endpoint
  }

  tags = {
    Environment = var.environment
    AlertType   = "database"
    Severity    = "critical"
  }
}

resource "aws_cloudwatch_metric_alarm" "database_failover_alert" {
  alarm_name          = "${var.cluster_name}-database-failover"
  alarm_description   = "Alert when database failover occurs"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 1
  metric_name         = "DatabaseFailoverCount"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Sum"
  threshold           = 0
  alarm_actions       = [aws_sns_topic.database_alerts.arn]
  ok_actions          = [aws_sns_topic.database_alerts.arn]

  dimensions = {
    DBClusterIdentifier = data.terraform_remote_state.primary.outputs.database_cluster_id
  }

  tags = {
    Environment = var.environment
    AlertType   = "database"
    Severity    = "critical"
  }
}

resource "aws_cloudwatch_metric_alarm" "redis_failover_alert" {
  alarm_name          = "${var.cluster_name}-redis-failover"
  alarm_description   = "Alert when Redis failover occurs"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 1
  metric_name         = "RedisFailoverCount"
  namespace           = "AWS/ElastiCache"
  period              = 60
  statistic           = "Sum"
  threshold           = 0
  alarm_actions       = [aws_sns_topic.cache_alerts.arn]
  ok_actions          = [aws_sns_topic.cache_alerts.arn]

  dimensions = {
    ReplicationGroupId = data.terraform_remote_state.primary.outputs.redis_replication_group_id
  }

  tags = {
    Environment = var.environment
    AlertType   = "cache"
    Severity    = "high"
  }
}

# Health Check Monitoring
resource "aws_cloudwatch_metric_alarm" "health_check_failure" {
  alarm_name          = "${var.cluster_name}-health-check-failure"
  alarm_description   = "Alert when health check fails"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 2
  metric_name         = "HealthCheckStatus"
  namespace           = "AWS/Route53"
  period              = 30
  statistic           = "Minimum"
  threshold           = 1.0  # Should be 1 (healthy)
  alarm_actions       = [aws_sns_topic.health_alerts.arn]
  ok_actions          = [aws_sns_topic.health_alerts.arn]

  dimensions = {
    HealthCheckId = data.terraform_remote_state.secondary.outputs.health_check_id
  }

  tags = {
    Environment = var.environment
    AlertType   = "health"
    Severity    = "critical"
  }
}

# RTO/RPO Monitoring
resource "aws_cloudwatch_metric_alarm" "rto_exceeded" {
  alarm_name          = "${var.cluster_name}-rto-exceeded"
  alarm_description   = "Alert when Recovery Time Objective is exceeded"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 1
  metric_name         = "RecoveryTime"
  namespace           = "BC/DR"
  period              = 300
  statistic           = "Maximum"
  threshold           = 3600  # 1 hour RTO
  alarm_actions       = [aws_sns_topic.dr_alerts.arn]
  ok_actions          = [aws_sns_topic.dr_alerts.arn]

  tags = {
    Environment = var.environment
    AlertType   = "dr"
    Severity    = "critical"
  }
}

resource "aws_cloudwatch_metric_alarm" "rpo_exceeded" {
  alarm_name          = "${var.cluster_name}-rpo-exceeded"
  alarm_description   = "Alert when Recovery Point Objective is exceeded"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods = 1
  metric_name         = "RecoveryPointGap"
  namespace           = "BC/DR"
  period              = 300
  statistic           = "Maximum"
  threshold           = 300  # 5 minutes RPO
  alarm_actions       = [aws_sns_topic.dr_alerts.arn]
  ok_actions          = [aws_sns_topic.dr_alerts.arn]

  tags = {
    Environment = var.environment
    AlertType   = "dr"
    Severity    = "critical"
  }
}

# SNS Topics for Alerts
resource "aws_sns_topic" "backup_alerts" {
  name = "${var.cluster_name}-backup-alerts"
  
  tags = {
    Environment = var.environment
    AlertType   = "backup"
  }
}

resource "aws_sns_topic" "database_alerts" {
  name = "${var.cluster_name}-database-alerts"
  
  tags = {
    Environment = var.environment
    AlertType   = "database"
  }
}

resource "aws_sns_topic" "cache_alerts" {
  name = "${var.cluster_name}-cache-alerts"
  
  tags = {
    Environment = var.environment
    AlertType   = "cache"
  }
}

resource "aws_sns_topic" "health_alerts" {
  name = "${var.cluster_name}-health-alerts"
  
  tags = {
    Environment = var.environment
    AlertType   = "health"
  }
}

resource "aws_sns_topic" "dr_alerts" {
  name = "${var.cluster_name}-dr-alerts"
  
  tags = {
    Environment = var.environment
    AlertType   = "disaster-recovery"
  }
}

# CloudWatch Log Groups for BC/DR
resource "aws_cloudwatch_log_group" "backup_operations" {
  name              = "/aws/backup/operations/${var.cluster_name}"
  retention_in_days = 90
  kms_key_id       = aws_kms_key.cloudwatch_monitoring.arn
}

resource "aws_cloudwatch_log_group" "recovery_operations" {
  name              = "/aws/dr/recovery-operations/${var.cluster_name}"
  retention_in_days = 2555  # 7 years for compliance
  kms_key_id       = aws_kms_key.cloudwatch_monitoring.arn
}

resource "aws_cloudwatch_log_group" "failover_operations" {
  name              = "/aws/dr/failover-operations/${var.cluster_name}"
  retention_in_days = 2555  # 7 years for compliance
  kms_key_id       = aws_kms_key.cloudwatch_monitoring.arn
}

resource "aws_cloudwatch_log_group" "compliance_audit" {
  name              = "/aws/compliance/audit/${var.cluster_name}"
  retention_in_days = 2555  # 7 years for compliance
  kms_key_id       = aws_kms_key.cloudwatch_monitoring.arn
}

resource "aws_cloudwatch_log_group" "replication_monitoring" {
  name              = "/aws/replication/monitoring/${var.cluster_name}"
  retention_in_days = 90
  kms_key_id       = aws_kms_key.cloudwatch_monitoring.arn
}

# EventBridge Rules for BC/DR Events
resource "aws_cloudwatch_event_rule" "backup_event" {
  name        = "${var.cluster_name}-backup-event"
  description = "Capture backup-related events"

  event_pattern = jsonencode({
    source = ["aws.backup"]
    detail-type = ["Backup Job State Changed", "Copy Job State Changed"]
    detail = {
      state = ["FAILED", "COMPLETED"]
    }
  })

  tags = {
    Environment = var.environment
    EventType   = "backup"
  }
}

resource "aws_cloudwatch_event_rule" "database_event" {
  name        = "${var.cluster_name}-database-event"
  description = "Capture database-related events"

  event_pattern = jsonencode({
    source = ["aws.rds"]
    detail-type = ["RDS DB Instance Event", "RDS DB Cluster Event"]
  })

  tags = {
    Environment = var.environment
    EventType   = "database"
  }
}

resource "aws_cloudwatch_event_rule" "dr_test_event" {
  name        = "${var.cluster_name}-dr-test-event"
  description = "Capture DR test events"

  event_pattern = jsonencode({
    source = ["custom.bcdr"]
    detail-type = ["DR Test Started", "DR Test Completed", "DR Test Failed"]
  })

  tags = {
    Environment = var.environment
    EventType   = "dr-test"
  }
}

# EventBridge Targets
resource "aws_cloudwatch_event_target" "backup_event_sns" {
  rule = aws_cloudwatch_event_rule.backup_event.name
  arn  = aws_sns_topic.backup_alerts.arn
}

resource "aws_cloudwatch_event_target" "database_event_sns" {
  rule = aws_cloudwatch_event_rule.database_event.name
  arn  = aws_sns_topic.database_alerts.arn
}

resource "aws_cloudwatch_event_target" "dr_test_event_sns" {
  rule = aws_cloudwatch_event_rule.dr_test_event.name
  arn  = aws_sns_topic.dr_alerts.arn
}

# Lambda Functions for Alert Processing
resource "aws_lambda_function" "alert_processor" {
  filename         = "lambda/alert-processor.zip"
  function_name    = "${var.cluster_name}-alert-processor"
  role            = aws_iam_role.lambda_alert_processor.arn
  handler         = "index.handler"
  runtime         = "python3.9"
  timeout         = 60
  memory_size     = 256

  environment {
    variables = {
      SLACK_WEBHOOK_URL = var.slack_webhook_url
      EMAIL_SNS_TOPIC_ARN = aws_sns_topic.backup_alerts.arn
      ENVIRONMENT = var.environment
      CLUSTER_NAME = var.cluster_name
    }
  }

  tags = {
    Environment = var.environment
    Function    = "alert-processor"
  }
}

# IAM Role for Alert Processor Lambda
data "aws_iam_policy_document" "lambda_alert_processor_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda_alert_processor" {
  name = "${var.cluster_name}-lambda-alert-processor-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_alert_processor_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_alert_processor_basic" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
  role       = aws_iam_role.lambda_alert_processor.name
}

resource "aws_iam_role_policy" "lambda_alert_processor" {
  name   = "${var.cluster_name}-lambda-alert-processor-policy"
  role   = aws_iam_role.lambda_alert_processor.id
  policy = data.aws_iam_policy_document.lambda_alert_processor_policy.json
}

data "aws_iam_policy_document" "lambda_alert_processor_policy" {
  statement {
    actions = [
      "sns:Publish"
    ]
    resources = [
      aws_sns_topic.backup_alerts.arn,
      aws_sns_topic.database_alerts.arn,
      aws_sns_topic.cache_alerts.arn,
      aws_sns_topic.health_alerts.arn,
      aws_sns_topic.dr_alerts.arn
    ]
  }

  statement {
    actions = [
      "cloudwatch:DescribeAlarms"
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

# Lambda Function for Recovery Metrics Collection
resource "aws_lambda_function" "recovery_metrics_collector" {
  filename         = "lambda/recovery-metrics-collector.zip"
  function_name    = "${var.cluster_name}-recovery-metrics-collector"
  role            = aws_iam_role.lambda_recovery_metrics.arn
  handler         = "index.handler"
  runtime         = "python3.9"
  timeout         = 300
  memory_size     = 512

  environment {
    variables = {
      PRIMARY_REGION_ENDPOINT = data.terraform_remote_state.primary.outputs.database_cluster_endpoint
      SECONDARY_REGION_ENDPOINT = data.terraform_remote_state.secondary.outputs.database_standby_endpoint
      CLOUDWATCH_NAMESPACE = "BC/DR"
      ENVIRONMENT = var.environment
    }
  }

  tags = {
    Environment = var.environment
    Function    = "recovery-metrics-collector"
  }
}

# Scheduled Event for Metrics Collection
resource "aws_cloudwatch_event_rule" "recovery_metrics_collection" {
  name        = "${var.cluster_name}-recovery-metrics-collection"
  description = "Collect recovery metrics every 5 minutes"

  schedule_expression = "cron(*/5 * * * ? *)"  # Every 5 minutes

  tags = {
    Environment = var.environment
    Function    = "metrics-collection"
  }
}

resource "aws_cloudwatch_event_target" "recovery_metrics_collection" {
  rule = aws_cloudwatch_event_rule.recovery_metrics_collection.name
  arn  = aws_lambda_function.recovery_metrics_collector.arn
}

resource "aws_lambda_permission" "recovery_metrics_collection" {
  statement_id  = "AllowExecutionFromCloudWatch"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.recovery_metrics_collector.arn
  principal     = "events.amazonaws.com"
  source_arn     = aws_cloudwatch_event_rule.recovery_metrics_collection.arn
}

# IAM Role for Recovery Metrics Collector
data "aws_iam_policy_document" "lambda_recovery_metrics_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda_recovery_metrics" {
  name = "${var.cluster_name}-lambda-recovery-metrics-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_recovery_metrics_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_recovery_metrics_basic" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
  role       = aws_iam_role.lambda_recovery_metrics.name
}

resource "aws_iam_role_policy" "lambda_recovery_metrics" {
  name   = "${var.cluster_name}-lambda-recovery-metrics-policy"
  role   = aws_iam_role.lambda_recovery_metrics.id
  policy = data.aws_iam_policy_document.lambda_recovery_metrics_policy.json
}

data "aws_iam_policy_document" "lambda_recovery_metrics_policy" {
  statement {
    actions = [
      "cloudwatch:PutMetricData"
    ]
    resources = ["*"]
  }

  statement {
    actions = [
      "rds:DescribeDBInstances",
      "rds:DescribeDBClusters"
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

# KMS Key for CloudWatch Monitoring
resource "aws_kms_key" "cloudwatch_monitoring" {
  description             = "CloudWatch monitoring encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-cloudwatch-monitoring-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "cloudwatch_monitoring" {
  name          = "alias/${var.cluster_name}-cloudwatch-monitoring"
  target_key_id = aws_kms_key.cloudwatch_monitoring.key_id
}

# Outputs
output "monitoring_outputs" {
  value = {
    cloudwatch_namespace = "BC/DR"
    backup_alerts_topic = aws_sns_topic.backup_alerts.arn
    database_alerts_topic = aws_sns_topic.database_alerts.arn
    cache_alerts_topic = aws_sns_topic.cache_alerts.arn
    health_alerts_topic = aws_sns_topic.health_alerts.arn
    dr_alerts_topic = aws_sns_topic.dr_alerts.arn
    backup_operations_log_group = aws_cloudwatch_log_group.backup_operations.name
    recovery_operations_log_group = aws_cloudwatch_log_group.recovery_operations.name
    failover_operations_log_group = aws_cloudwatch_log_group.failover_operations.name
    compliance_audit_log_group = aws_cloudwatch_log_group.compliance_audit.name
    replication_monitoring_log_group = aws_cloudwatch_log_group.replication_monitoring.name
    backup_event_rule = aws_cloudwatch_event_rule.backup_event.name
    database_event_rule = aws_cloudwatch_event_rule.database_event.name
    dr_test_event_rule = aws_cloudwatch_event_rule.dr_test_event.name
    alert_processor_function = aws_lambda_function.alert_processor.function_name
    recovery_metrics_collector_function = aws_lambda_function.recovery_metrics_collector.function_name
    recovery_metrics_collection_rule = aws_cloudwatch_event_rule.recovery_metrics_collection.name
    kms_key_arn = aws_kms_key.cloudwatch_monitoring.arn
  }
}