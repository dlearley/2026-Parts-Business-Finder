# Auto Scaling for ECS Services

# CloudWatch Alarms for Blue Service
resource "aws_cloudwatch_metric_alarm" "blue_cpu_high" {
  alarm_name          = "${var.app_name}-blue-cpu-high-${var.environment}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = "120"
  statistic           = "Average"
  threshold           = "75"
  alarm_description   = "This metric monitors ECS Blue service CPU utilization"

  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.blue.name
  }

  alarm_actions = [aws_appautoscaling_policy.blue_scale_up.arn]

  tags = {
    Name = "${var.app_name}-blue-cpu-high-${var.environment}"
  }
}

resource "aws_cloudwatch_metric_alarm" "blue_cpu_low" {
  alarm_name          = "${var.app_name}-blue-cpu-low-${var.environment}"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = "120"
  statistic           = "Average"
  threshold           = "25"
  alarm_description   = "This metric monitors ECS Blue service CPU for scale down"

  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.blue.name
  }

  alarm_actions = [aws_appautoscaling_policy.blue_scale_down.arn]

  tags = {
    Name = "${var.app_name}-blue-cpu-low-${var.environment}"
  }
}

resource "aws_cloudwatch_metric_alarm" "blue_memory_high" {
  alarm_name          = "${var.app_name}-blue-memory-high-${var.environment}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = "120"
  statistic           = "Average"
  threshold           = "80"
  alarm_description   = "This metric monitors ECS Blue service memory utilization"

  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.blue.name
  }

  alarm_actions = [aws_appautoscaling_policy.blue_scale_up.arn]

  tags = {
    Name = "${var.app_name}-blue-memory-high-${var.environment}"
  }
}

# Auto Scaling Target for Blue Service
resource "aws_appautoscaling_target" "blue" {
  max_capacity       = 10
  min_capacity       = 2
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.blue.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

# Auto Scaling Policies for Blue Service
resource "aws_appautoscaling_policy" "blue_scale_up" {
  name               = "${var.app_name}-blue-scale-up-${var.environment}"
  policy_type        = "StepScaling"
  resource_id        = aws_appautoscaling_target.blue.resource_id
  scalable_dimension = aws_appautoscaling_target.blue.scalable_dimension
  service_namespace  = aws_appautoscaling_target.blue.service_namespace

  step_scaling_policy_configuration {
    adjustment_type         = "ChangeInCapacity"
    cooldown                = 60
    metric_aggregation_type = "Average"

    step_adjustment {
      metric_interval_lower_bound = 0
      scaling_adjustment          = 1
    }
  }
}

resource "aws_appautoscaling_policy" "blue_scale_down" {
  name               = "${var.app_name}-blue-scale-down-${var.environment}"
  policy_type        = "StepScaling"
  resource_id        = aws_appautoscaling_target.blue.resource_id
  scalable_dimension = aws_appautoscaling_target.blue.scalable_dimension
  service_namespace  = aws_appautoscaling_target.blue.service_namespace

  step_scaling_policy_configuration {
    adjustment_type         = "ChangeInCapacity"
    cooldown                = 300
    metric_aggregation_type = "Average"

    step_adjustment {
      metric_interval_upper_bound = 0
      scaling_adjustment          = -1
    }
  }
}

# Target Tracking Scaling Policy (Alternative)
resource "aws_appautoscaling_policy" "blue_target_tracking" {
  name               = "${var.app_name}-blue-target-tracking-${var.environment}"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.blue.resource_id
  scalable_dimension = aws_appautoscaling_target.blue.scalable_dimension
  service_namespace  = aws_appautoscaling_target.blue.service_namespace

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }

    target_value       = 70.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# Auto Scaling Target for Green Service
resource "aws_appautoscaling_target" "green" {
  max_capacity       = 10
  min_capacity       = 0
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.green.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

# ALB Request Count Alarms
resource "aws_cloudwatch_metric_alarm" "request_count_high" {
  alarm_name          = "${var.app_name}-request-count-high-${var.environment}"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "RequestCountPerTarget"
  namespace           = "AWS/ApplicationELB"
  period              = "60"
  statistic           = "Sum"
  threshold           = "1000"
  alarm_description   = "Alert when request count per target is high"

  dimensions = {
    TargetGroup  = aws_lb_target_group.blue.arn_suffix
    LoadBalancer = aws_lb.main.arn_suffix
  }

  alarm_actions = [aws_appautoscaling_policy.blue_scale_up.arn]

  tags = {
    Name = "${var.app_name}-request-count-high-${var.environment}"
  }
}

# RDS Auto Scaling for Read Replicas (if needed in future)
# resource "aws_appautoscaling_target" "rds_replicas" {
#   max_capacity       = 5
#   min_capacity       = 0
#   resource_id        = "cluster:${aws_rds_cluster.main.cluster_identifier}"
#   scalable_dimension = "rds:cluster:ReadReplicaCount"
#   service_namespace  = "rds"
# }
