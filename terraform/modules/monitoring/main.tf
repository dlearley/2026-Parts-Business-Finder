locals {
  name_prefix = "parts-finder-${var.environment}"
}

resource "aws_sns_topic" "alerts" {
  count = var.enable_monitoring ? 1 : 0

  name = "parts-finder-alerts-${var.environment}"

  tags = var.tags
}

resource "aws_cloudwatch_log_group" "app" {
  count = var.enable_monitoring ? 1 : 0

  name              = "/parts-finder/application"
  retention_in_days = 30

  tags = var.tags
}

resource "aws_cloudwatch_log_group" "rds" {
  count = var.enable_monitoring ? 1 : 0

  name              = "/aws/rds/instance/${var.rds_instance_identifier}"
  retention_in_days = 30

  tags = var.tags
}

resource "aws_cloudwatch_log_group" "redis" {
  count = var.enable_monitoring ? 1 : 0

  name              = "/aws/elasticache/${var.redis_replication_group_id}"
  retention_in_days = 30

  tags = var.tags
}

resource "aws_cloudwatch_dashboard" "this" {
  count = var.enable_monitoring ? 1 : 0

  dashboard_name = "parts-finder-${var.environment}"

  dashboard_body = jsonencode({
    widgets = [
      {
        type  = "metric"
        x     = 0
        y     = 0
        width = 12
        height = 6
        properties = {
          title  = "RDS CPU / Connections"
          region = var.region
          metrics = [
            ["AWS/RDS", "CPUUtilization", "DBInstanceIdentifier", var.rds_instance_identifier],
            ["AWS/RDS", "DatabaseConnections", "DBInstanceIdentifier", var.rds_instance_identifier, { yAxis = "right" }]
          ]
        }
      },
      {
        type  = "metric"
        x     = 12
        y     = 0
        width = 12
        height = 6
        properties = {
          title  = "Redis CPU / Evictions"
          region = var.region
          metrics = [
            ["AWS/ElastiCache", "CPUUtilization", "ReplicationGroupId", var.redis_replication_group_id],
            ["AWS/ElastiCache", "Evictions", "ReplicationGroupId", var.redis_replication_group_id, { stat = "Sum", yAxis = "right" }]
          ]
        }
      }
    ]
  })
}

resource "aws_cloudwatch_metric_alarm" "app_error_rate" {
  count = var.enable_monitoring ? 1 : 0

  alarm_name          = "${local.name_prefix}-app-error-rate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "ErrorRate"
  namespace           = "PartsFinderApp"
  period              = 60
  statistic           = "Average"
  threshold           = 1

  tags = var.tags
}
