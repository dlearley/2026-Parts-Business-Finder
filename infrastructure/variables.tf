variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment (dev, staging, production)"
  type        = string
}

variable "app_name" {
  description = "Application name prefix"
  type        = string
  default     = "parts-finder"
}

variable "app_version" {
  description = "Application version to deploy"
  type        = string
}

variable "container_image" {
  description = "Container image (including tag) used for ECS task"
  type        = string
  default     = "public.ecr.aws/nginx/nginx:stable-alpine"
}

variable "db_username" {
  description = "Database username"
  type        = string
  sensitive   = true
}

variable "db_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t3.micro"
}

variable "db_allocated_storage" {
  description = "Allocated storage (GB)"
  type        = number
  default     = 20
}

variable "db_multi_az" {
  description = "Enable Multi-AZ"
  type        = bool
  default     = true
}

variable "backup_retention_days" {
  description = "RDS backup retention in days"
  type        = number
  default     = 30
}

variable "desired_count_blue" {
  description = "Desired task count for blue service"
  type        = number
  default     = 2
}

variable "desired_count_green" {
  description = "Desired task count for green service"
  type        = number
  default     = 0
}

variable "ecs_task_cpu" {
  description = "Fargate task CPU units"
  type        = number
  default     = 512
}

variable "ecs_task_memory" {
  description = "Fargate task memory (MiB)"
  type        = number
  default     = 1024
}

variable "enable_deletion_protection" {
  description = "Enable deletion protection for critical resources"
  type        = bool
  default     = false
}

variable "public_domain_name" {
  description = "Optional domain name used for documentation and DNS planning"
  type        = string
  default     = ""
}
