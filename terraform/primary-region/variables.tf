# Terraform Configuration for Primary Region (us-east-1)

# Provider Configuration
terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.0"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.0"
    }
  }
  
  backend "s3" {
    bucket = "bc-dr-terraform-state"
    key    = "primary-region/terraform.tfstate"
    region = "us-east-1"
    encrypt = true
  }
}

provider "aws" {
  region = var.primary_region
  
  default_tags {
    tags = {
      Environment = var.environment
      Region      = var.primary_region
      Project     = "BC-DR-Implementation"
      ManagedBy   = "Terraform"
    }
  }
}

# Variables
variable "environment" {
  description = "Environment name"
  type        = string
  default     = "production"
}

variable "primary_region" {
  description = "Primary region"
  type        = string
  default     = "us-east-1"
}

variable "secondary_region" {
  description = "Secondary region"
  type        = string
  default     = "us-west-2"
}

variable "tertiary_region" {
  description = "Tertiary backup region"
  type        = string
  default     = "eu-west-1"
}

variable "cluster_name" {
  description = "EKS cluster name"
  type        = string
  default     = "bc-dr-primary-cluster"
}

variable "node_groups" {
  description = "EKS node groups configuration"
  type = map(object({
    instance_types = list(string)
    capacity_type  = string
    scaling_config = object({
      desired_size = number
      max_size     = number
      min_size     = number
    })
    k8s_labels     = map(string)
    taints         = list(object({
      key    = string
      value  = string
      effect = string
    }))
  }))
  
  default = {
    main = {
      instance_types = ["m5.large", "m5.xlarge", "m5.2xlarge"]
      capacity_type  = "ON_DEMAND"
      scaling_config = {
        desired_size = 3
        max_size     = 10
        min_size     = 2
      }
      k8s_labels = {
        Environment = "production"
        NodeType    = "general"
      }
      taints = []
    }
    database = {
      instance_types = ["r5.xlarge", "r5.2xlarge"]
      capacity_type  = "ON_DEMAND"
      scaling_config = {
        desired_size = 2
        max_size     = 5
        min_size     = 2
      }
      k8s_labels = {
        Environment = "production"
        NodeType    = "database"
      }
      taints = []
    }
    monitoring = {
      instance_types = ["t3.medium", "t3.large"]
      capacity_type  = "SPOT"
      scaling_config = {
        desired_size = 2
        max_size     = 5
        min_size     = 1
      }
      k8s_labels = {
        Environment = "production"
        NodeType    = "monitoring"
      }
      taints = []
    }
  }
}

variable "database_config" {
  description = "RDS database configuration"
  type = object({
    instance_class    = string
    allocated_storage = number
    storage_type      = string
    engine            = string
    engine_version    = string
    multi_az          = bool
    backup_retention  = number
    backup_window     = string
    maintenance_window = string
    storage_encrypted = bool
    deletion_protection = bool
  })
  
  default = {
    instance_class      = "db.r5.large"
    allocated_storage   = 100
    storage_type       = "gp3"
    engine            = "postgres"
    engine_version    = "14.9"
    multi_az          = true
    backup_retention  = 30
    backup_window     = "03:00-04:00"
    maintenance_window = "sun:04:00-sun:05:00"
    storage_encrypted = true
    deletion_protection = true
  }
}

variable "redis_config" {
  description = "ElastiCache Redis configuration"
  type = object({
    node_type           = string
    num_cache_nodes     = number
    parameter_group_name = string
    port               = number
    engine_version     = string
    multi_az_enabled   = bool
    automatic_failover_enabled = bool
    snapshot_retention_limit = number
    snapshot_window    = string
  })
  
  default = {
    node_type           = "cache.r6g.large"
    num_cache_nodes     = 3
    parameter_group_name = "default.redis7"
    port               = 6379
    engine_version     = "7.0"
    multi_az_enabled   = true
    automatic_failover_enabled = true
    snapshot_retention_limit = 7
    snapshot_window    = "03:00-05:00"
  }
}

variable "backup_config" {
  description = "Backup storage configuration"
  type = object({
    lifecycle_days_transition = list(number)
    lifecycle_days_expiration = list(number)
    replication_enabled       = bool
    cross_region_replica_count = number
  })
  
  default = {
    lifecycle_days_transition = [30, 90]
    lifecycle_days_expiration = [365, 2555]
    replication_enabled       = true
    cross_region_replica_count = 1
  }
}