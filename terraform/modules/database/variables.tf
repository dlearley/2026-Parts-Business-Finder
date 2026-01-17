variable "environment" {
  type        = string
  description = "Environment"
}

variable "region" {
  type        = string
  description = "AWS region"
}

variable "vpc_id" {
  type        = string
  description = "VPC ID"
}

variable "db_subnet_ids" {
  type        = list(string)
  description = "Database subnet IDs"
}

variable "security_group_id" {
  type        = string
  description = "Security group ID for the DB"
  default     = null
}

variable "kubernetes_nodes_security_group_id" {
  type        = string
  description = "Kubernetes nodes SG (used if security_group_id is not provided)"
  default     = null
}

variable "database_name" {
  type        = string
  description = "Database name"
  default     = "parts_finder"
}

variable "username" {
  type        = string
  description = "Master username"
  default     = "postgres"
}

variable "engine_version" {
  type        = string
  description = "PostgreSQL engine version"
  default     = "16"
}

variable "instance_class" {
  type        = string
  description = "DB instance class"
  default     = "db.r6g.xlarge"
}

variable "allocated_storage_gb" {
  type        = number
  description = "Allocated storage (GB)"
  default     = 100
}

variable "multi_az" {
  type        = bool
  description = "Enable Multi-AZ"
  default     = null
}

variable "enable_read_replica" {
  type        = bool
  description = "Create a single read replica"
  default     = null
}

variable "deletion_protection" {
  type        = bool
  description = "Deletion protection"
  default     = null
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
