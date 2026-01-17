variable "environment" {
  type        = string
  description = "Environment"
}

variable "region" {
  type        = string
  description = "AWS region"
}

variable "bucket_name" {
  type        = string
  description = "Application bucket name"
}

variable "logging_bucket_name" {
  type        = string
  description = "Access logging bucket name"
}

variable "allowed_role_arns" {
  type        = list(string)
  description = "IAM role ARNs allowed to read/write objects"
  default     = []
}

variable "cors_allowed_origins" {
  type        = list(string)
  description = "CORS allowed origins"
  default     = []
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
