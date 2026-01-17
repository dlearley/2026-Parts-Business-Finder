output "rds_endpoint" {
  value = aws_db_instance.primary.address
}

output "rds_read_replica_endpoint" {
  value = try(aws_db_instance.replica[0].address, null)
}

output "db_name" {
  value = var.database_name
}

output "db_username" {
  value = var.username
}

output "security_group_id" {
  value = local.db_security_group_id
}

output "db_instance_identifier" {
  value = aws_db_instance.primary.id
}

output "db_secret_arn" {
  value = aws_db_instance.primary.master_user_secret[0].secret_arn
}
