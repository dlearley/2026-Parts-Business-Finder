output "kubernetes_cluster_name" {
  value = module.kubernetes.cluster_name
}

output "kubernetes_cluster_endpoint" {
  value = module.kubernetes.cluster_endpoint
}

output "kubernetes_oidc_provider_arn" {
  value = module.kubernetes.oidc_provider_arn
}

output "rds_endpoint" {
  value     = module.database.rds_endpoint
  sensitive = true
}

output "rds_read_replica_endpoint" {
  value     = module.database.rds_read_replica_endpoint
  sensitive = true
}

output "db_secret_arn" {
  value     = module.database.db_secret_arn
  sensitive = true
}

output "redis_endpoint" {
  value     = module.cache.redis_primary_endpoint
  sensitive = true
}

output "redis_reader_endpoint" {
  value     = module.cache.redis_reader_endpoint
  sensitive = true
}

output "redis_secret_arn" {
  value     = module.cache.redis_secret_arn
  sensitive = true
}

output "s3_bucket_name" {
  value = module.storage.bucket_name
}

output "alb_dns_name" {
  value = var.alb_dns_name
}

output "sns_topic_arn" {
  value = module.monitoring.sns_topic_arn
}

output "api_endpoint" {
  value = "https://api.${var.domain_name}"
}
