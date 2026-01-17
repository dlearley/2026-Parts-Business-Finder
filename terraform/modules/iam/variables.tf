variable "environment" {
  type        = string
  description = "Environment"
}

variable "region" {
  type        = string
  description = "AWS region"
}

variable "oidc_provider_arn" {
  type        = string
  description = "EKS OIDC provider ARN"
}

variable "oidc_provider_url" {
  type        = string
  description = "EKS OIDC provider URL"
}

variable "bucket_name" {
  type        = string
  description = "S3 bucket name"
}

variable "bucket_arn" {
  type        = string
  description = "S3 bucket ARN"
}

variable "k8s_namespace" {
  type        = string
  description = "Kubernetes namespace containing service accounts"
  default     = "parts-finder"
}

variable "db_secret_arn" {
  type        = string
  description = "Secrets Manager secret ARN for the DB"
  default     = null
}

variable "redis_secret_arn" {
  type        = string
  description = "Secrets Manager secret ARN for Redis"
  default     = null
}

variable "admin_principal_arns" {
  type        = list(string)
  description = "Principals allowed to assume the admin role"
  default     = []
}

variable "node_role_arn" {
  type        = string
  description = "EKS node role ARN (created by kubernetes module)"
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
