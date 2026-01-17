output "redis_primary_endpoint" {
  value = aws_elasticache_replication_group.this.primary_endpoint_address
}

output "redis_reader_endpoint" {
  value = aws_elasticache_replication_group.this.reader_endpoint_address
}

output "port" {
  value = 6379
}

output "security_group_id" {
  value = local.redis_security_group_id
}

output "redis_secret_arn" {
  value = aws_secretsmanager_secret.redis.arn
}

output "replication_group_id" {
  value = aws_elasticache_replication_group.this.id
}
