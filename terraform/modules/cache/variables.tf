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

variable "subnet_ids" {
  type        = list(string)
  description = "Subnet IDs for the Redis subnet group"
}

variable "security_group_id" {
  type        = string
  description = "Security group ID for Redis"
  default     = null
}

variable "kubernetes_nodes_security_group_id" {
  type        = string
  description = "Kubernetes nodes SG (used if security_group_id is not provided)"
  default     = null
}

variable "engine_version" {
  type        = string
  description = "Redis engine version"
  default     = "7.1"
}

variable "node_type" {
  type        = string
  description = "Node type"
  default     = "cache.r6g.xlarge"
}

variable "cluster_mode_enabled" {
  type        = bool
  description = "Enable Redis cluster mode (sharding)"
  default     = null
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
