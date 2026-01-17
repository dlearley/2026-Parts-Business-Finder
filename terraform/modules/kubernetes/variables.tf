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

variable "cluster_version" {
  type        = string
  description = "Kubernetes version"
  default     = "1.27"
}

variable "vpc_id" {
  type        = string
  description = "VPC ID"
}

variable "private_subnet_ids" {
  type        = list(string)
  description = "Private subnet IDs"
}

variable "public_subnet_ids" {
  type        = list(string)
  description = "Public subnet IDs"
}

variable "kubernetes_nodes_sg_id" {
  type        = string
  description = "Security group ID for Kubernetes worker nodes"
}

variable "cluster_service_ipv4_cidr" {
  type        = string
  description = "Service IPv4 CIDR"
  default     = "172.20.0.0/16"
}

variable "endpoint_public_access" {
  type        = bool
  description = "Enable public endpoint access"
  default     = true
}

variable "endpoint_private_access" {
  type        = bool
  description = "Enable private endpoint access"
  default     = true
}

variable "min_size" {
  type        = number
  description = "Primary node group min size"
  default     = 3
}

variable "max_size" {
  type        = number
  description = "Primary node group max size"
  default     = 20
}

variable "desired_size" {
  type        = number
  description = "Primary node group desired size"
  default     = 5
}

variable "primary_instance_types" {
  type        = list(string)
  description = "On-demand node group instance types"
  default     = ["t3.large"]
}

variable "spot_instance_types" {
  type        = list(string)
  description = "Spot node group instance types"
  default     = ["t3.large", "t3a.large"]
}

variable "spot_min_size" {
  type        = number
  description = "Spot node group min size"
  default     = 0
}

variable "spot_max_size" {
  type        = number
  description = "Spot node group max size"
  default     = 10
}

variable "spot_desired_size" {
  type        = number
  description = "Spot node group desired size"
  default     = 0
}

variable "disk_size_gb" {
  type        = number
  description = "Node disk size in GB"
  default     = 50
}

variable "tags" {
  type        = map(string)
  description = "Tags"
  default     = {}
}
