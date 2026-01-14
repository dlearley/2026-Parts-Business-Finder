output "alb_dns_name" {
  description = "Public DNS name for the application load balancer"
  value       = aws_lb.main.dns_name
}

output "alb_listener_arn" {
  description = "ALB listener ARN used for blue-green traffic switching"
  value       = aws_lb_listener.http.arn
}

output "target_group_blue_arn" {
  description = "Blue target group ARN"
  value       = aws_lb_target_group.blue.arn
}

output "target_group_green_arn" {
  description = "Green target group ARN"
  value       = aws_lb_target_group.green.arn
}

output "ecs_cluster_name" {
  description = "ECS cluster name"
  value       = aws_ecs_cluster.main.name
}

output "ecs_service_blue_name" {
  description = "ECS blue service name"
  value       = aws_ecs_service.blue.name
}

output "ecs_service_green_name" {
  description = "ECS green service name"
  value       = aws_ecs_service.green.name
}

output "rds_endpoint" {
  description = "RDS endpoint"
  value       = aws_db_instance.main.endpoint
}

output "redis_endpoint" {
  description = "ElastiCache primary endpoint"
  value       = aws_elasticache_cluster.main.cache_nodes[0].address
}

output "db_secret_arn" {
  description = "Secrets Manager secret ARN containing DATABASE_URL"
  value       = aws_secretsmanager_secret.db_url.arn
}
