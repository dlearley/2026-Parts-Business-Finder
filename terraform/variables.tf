variable "cloud_provider" {
  type        = string
  description = "Cloud provider (aws, gcp, azure)"
  default     = "aws"

  validation {
    condition     = contains(["aws", "gcp", "azure"], var.cloud_provider)
    error_message = "Must be aws, gcp, or azure"
  }
}

variable "environment" {
  type        = string
  description = "Environment name (dev, staging, production)"

  validation {
    condition     = contains(["dev", "staging", "production"], var.environment)
    error_message = "Must be dev, staging, or production"
  }
}

variable "region" {
  type        = string
  description = "Cloud region"
  default     = "us-east-1"
}

variable "cluster_version" {
  type        = string
  description = "Kubernetes version"
  default     = "1.27"
}

variable "vpc_cidr" {
  type        = string
  description = "VPC CIDR block"
  default     = "10.0.0.0/16"
}

variable "cluster_min_size" {
  type        = number
  description = "Minimum cluster node count"
  default     = 3
}

variable "cluster_max_size" {
  type        = number
  description = "Maximum cluster node count"
  default     = 20
}

variable "cluster_desired_size" {
  type        = number
  description = "Desired cluster node count"
  default     = 5
}

variable "database_instance_class" {
  type        = string
  description = "RDS instance class"
  default     = "db.r6g.xlarge"
}

variable "database_allocated_storage" {
  type        = number
  description = "RDS storage in GB"
  default     = 100
}

variable "database_username" {
  type        = string
  description = "Database master username"
  default     = "postgres"
}

variable "redis_node_type" {
  type        = string
  description = "ElastiCache node type"
  default     = "cache.r6g.xlarge"
}

variable "enable_monitoring" {
  type        = bool
  description = "Enable CloudWatch monitoring resources"
  default     = true
}

variable "enable_kubernetes_provider" {
  type        = bool
  description = "Enable configuration of Kubernetes/Helm providers (requires a second apply after the EKS cluster exists)"
  default     = false
}

variable "manage_aws_auth" {
  type        = bool
  description = "Manage the aws-auth ConfigMap (requires enable_kubernetes_provider = true)"
  default     = false
}

variable "apply_k8s_manifests" {
  type        = bool
  description = "Apply Kubernetes manifests via kubectl (requires local tools installed)"
  default     = false
}

variable "k8s_kustomize_path" {
  type        = string
  description = "Path to Kustomize overlay to apply when apply_k8s_manifests = true"
  default     = "../k8s/overlays/production"
}

variable "tags" {
  type        = map(string)
  description = "Common tags for all resources"
  default = {
    Project   = "parts-finder"
    ManagedBy = "Terraform"
  }
}

# Optional (for GCP / Azure)
variable "gcp_project" {
  type        = string
  description = "GCP project ID (when cloud_provider = gcp)"
  default     = null
}

variable "gcp_region" {
  type        = string
  description = "GCP region (when cloud_provider = gcp)"
  default     = "us-central1"
}

# DNS / domain
variable "domain_name" {
  type        = string
  description = "Base domain name for Route53 / ACM (e.g. parts-finder.com)"
  default     = "parts-finder.com"
}

variable "route53_zone_id" {
  type        = string
  description = "Existing Route53 Hosted Zone ID. If null and create_route53_zone = true, a zone will be created."
  default     = null
}

variable "create_route53_zone" {
  type        = bool
  description = "Create a Route53 hosted zone for domain_name"
  default     = false
}

variable "alb_dns_name" {
  type        = string
  description = "DNS name of the ALB created by the ingress controller (for Route53 alias records)"
  default     = null
}

variable "alb_zone_id" {
  type        = string
  description = "Hosted zone ID of the ALB (for Route53 alias records)"
  default     = null
}

variable "create_dns_records" {
  type        = bool
  description = "Create Route53 records pointing api.<domain_name> to the ALB"
  default     = false
}

# Admin / access
variable "admin_principal_arns" {
  type        = list(string)
  description = "IAM principal ARNs allowed to assume the admin role"
  default     = []
}

variable "k8s_namespace" {
  type        = string
  description = "Kubernetes namespace for service accounts used by IRSA roles"
  default     = "parts-finder"
}

# State backend bootstrap (optional)
variable "bootstrap_state_backend" {
  type        = bool
  description = "If true, create the S3 bucket and DynamoDB table used for remote state (run with 'terraform init -backend=false')"
  default     = false
}

variable "state_bucket_name" {
  type        = string
  description = "S3 bucket name for Terraform state"
  default     = "parts-finder-terraform-state"
}

variable "state_lock_table" {
  type        = string
  description = "DynamoDB table name for Terraform state locking"
  default     = "terraform-locks"
}

variable "state_region" {
  type        = string
  description = "AWS region for the Terraform state backend"
  default     = "us-east-1"
}
