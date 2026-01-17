locals {
  name_prefix         = "parts-finder-${var.environment}"
  is_production       = var.environment == "production"
  cluster_mode_effective = coalesce(var.cluster_mode_enabled, local.is_production)

  num_cache_clusters = local.is_production ? 3 : 1
  replicas_per_node_group = local.is_production ? 2 : 0
  automatic_failover = local.is_production
  multi_az           = local.is_production
}

resource "random_password" "auth" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

resource "aws_secretsmanager_secret" "redis" {
  name                    = "${local.name_prefix}/redis/auth-token"
  recovery_window_in_days = 7

  tags = var.tags
}

resource "aws_secretsmanager_secret_version" "redis" {
  secret_id = aws_secretsmanager_secret.redis.id

  secret_string = jsonencode({
    auth_token = random_password.auth.result
  })
}

resource "aws_elasticache_subnet_group" "this" {
  name       = "${local.name_prefix}-redis-subnets"
  subnet_ids = var.subnet_ids

  tags = var.tags
}

resource "aws_elasticache_parameter_group" "this" {
  name   = "${local.name_prefix}-redis7"
  family = "redis7"

  parameter {
    name  = "maxmemory-policy"
    value = "allkeys-lru"
  }

  parameter {
    name  = "timeout"
    value = "0"
  }

  parameter {
    name  = "tcp-keepalive"
    value = "300"
  }

  parameter {
    name  = "appendonly"
    value = "yes"
  }

  parameter {
    name  = "appendfsync"
    value = "everysec"
  }

  tags = var.tags
}

resource "aws_security_group" "redis" {
  count = var.security_group_id == null ? 1 : 0

  name        = "${local.name_prefix}-redis"
  description = "Redis security group"
  vpc_id      = var.vpc_id

  ingress {
    description     = "Redis from Kubernetes"
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [var.kubernetes_nodes_security_group_id]
  }

  egress = []

  tags = merge(var.tags, {
    Name = "${local.name_prefix}-redis-sg"
  })
}

locals {
  redis_security_group_id = coalesce(var.security_group_id, try(aws_security_group.redis[0].id, null))
}

resource "aws_elasticache_replication_group" "this" {
  replication_group_id          = "${local.name_prefix}-redis"
  description                   = "Parts Finder Redis (${var.environment})"

  engine         = "redis"
  engine_version = var.engine_version
  node_type      = var.node_type
  port           = 6379

  parameter_group_name = aws_elasticache_parameter_group.this.name
  subnet_group_name    = aws_elasticache_subnet_group.this.name
  security_group_ids   = [local.redis_security_group_id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                 = random_password.auth.result

  snapshot_retention_limit = 5
  snapshot_window          = "03:00-04:00"

  automatic_failover_enabled = local.automatic_failover
  multi_az_enabled           = local.multi_az

  dynamic "cluster_mode" {
    for_each = local.cluster_mode_effective ? [1] : []
    content {
      num_node_groups         = 1
      replicas_per_node_group = local.replicas_per_node_group
    }
  }

  num_cache_clusters = local.cluster_mode_effective ? null : local.num_cache_clusters

  tags = var.tags

  depends_on = [aws_secretsmanager_secret_version.redis]
}

resource "aws_cloudwatch_metric_alarm" "cpu_high" {
  alarm_name          = "${local.name_prefix}-redis-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ElastiCache"
  period              = 60
  statistic           = "Average"
  threshold           = 75

  dimensions = {
    ReplicationGroupId = aws_elasticache_replication_group.this.id
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "evictions" {
  alarm_name          = "${local.name_prefix}-redis-evictions"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Evictions"
  namespace           = "AWS/ElastiCache"
  period              = 60
  statistic           = "Sum"
  threshold           = 1000

  dimensions = {
    ReplicationGroupId = aws_elasticache_replication_group.this.id
  }

  tags = var.tags
}

resource "aws_cloudwatch_metric_alarm" "network_in" {
  alarm_name          = "${local.name_prefix}-redis-network-in"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "NetworkBytesIn"
  namespace           = "AWS/ElastiCache"
  period              = 60
  statistic           = "Sum"
  threshold           = 1073741824

  dimensions = {
    ReplicationGroupId = aws_elasticache_replication_group.this.id
  }

  tags = var.tags
}
