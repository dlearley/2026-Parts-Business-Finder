output "sns_topic_arn" {
  value = try(aws_sns_topic.alerts[0].arn, null)
}

output "log_group_names" {
  value = {
    application = try(aws_cloudwatch_log_group.app[0].name, null)
    rds         = try(aws_cloudwatch_log_group.rds[0].name, null)
    redis       = try(aws_cloudwatch_log_group.redis[0].name, null)
  }
}

output "dashboard_name" {
  value = try(aws_cloudwatch_dashboard.this[0].dashboard_name, null)
}
