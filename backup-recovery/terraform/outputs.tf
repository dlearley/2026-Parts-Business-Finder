# Terraform Outputs for Backup & DR Infrastructure

# Database Configuration
rds_endpoint = "parts-finder-db.xxxxx.us-east-1.rds.amazonaws.com"
rds_port = 5432
rds_database = "parts_finder"
rds_instance_class = "db.r6g.2xlarge"

# Multi-AZ Configuration
multi_az_enabled = true
primary_availability_zone = "us-east-1a"
secondary_availability_zone = "us-east-1b"

# Backup Configuration
s3_backup_bucket = "parts-finder-backups"
backup_retention_days = 30
cross_region_replication = true
secondary_region = "us-west-2"

# KMS Encryption
kms_key_id = "arn:aws:kms:us-east-1:123456789:key/xxxxx"
encryption_algorithm = "aws:kms"

# ElastiCache Configuration
elasticache_endpoint = "parts-finder-cache.xxxxx.cache.amazonaws.com"
elasticache_port = 6379
elasticache_cluster_mode = "enabled"

# AWS Backup
backup_vault_arn = "arn:aws:backup:us-east-1:123456789:backup-vault:parts-finder-backup-vault"
backup_plan_id = "arn:aws:backup:us-east-1:123456789:backup-plan:xxxxx"

# RTO/RPO Targets
rto_database_seconds = 900      # 15 minutes
rpo_database_seconds = 300      # 5 minutes
rto_region_seconds = 3600       # 60 minutes
rpo_region_seconds = 600        # 10 minutes

# Monitoring
cloudwatch_namespace = "PartsFinder/Backup"
sns_topic_arn_critical = "arn:aws:sns:us-east-1:123456789:critical-alerts"
sns_topic_arn_warning = "arn:aws:sns:us-east-1:123456789:warning-alerts"

# Connection Pooler
pgbouncer_endpoint = "parts-finder-pgbouncer.xxxxx.us-east-1.elb.amazonaws.com"
pgbouncer_port = 5432

# DNS Configuration
api_dns_name = "api.parts-finder.com"
api_dns_ttl = 60
secondary_api_dns_name = "api-dr.parts-finder.com"
