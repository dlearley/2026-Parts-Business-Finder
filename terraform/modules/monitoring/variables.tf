variable "environment" {
  type        = string
  description = "Environment"
}

variable "region" {
  type        = string
  description = "AWS region"
}

variable "cluster_name" {
  type        = string
  description = "EKS cluster name"
}

variable "rds_instance_identifier" {
  type        = string
  description = "RDS instance identifier"
}

variable "redis_replication_group_id" {
  type        = string
  description = "ElastiCache replication group ID"
}

variable "enable_monitoring" {
  type        = bool
  description = "Whether to create monitoring resources"
  default     = true
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
