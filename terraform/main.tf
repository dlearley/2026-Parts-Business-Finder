# AWS Provider Configuration
terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.23"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.12"
    }
  }

  backend "s3" {
    bucket         = "parts-finder-terraform-state"
    key            = "infrastructure/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "parts-finder-terraform-locks"
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "Parts Business Finder"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

provider "kubernetes" {
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    command     = "aws"
    args = [
      "eks",
      "get-token",
      "--cluster-name",
      module.eks.cluster_name,
      "--region",
      var.aws_region
    ]
  }
}

provider "helm" {
  kubernetes {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
    exec {
      api_version = "client.authentication.k8s.io/v1beta1"
      command     = "aws"
      args = [
        "eks",
        "get-token",
        "--cluster-name",
        module.eks.cluster_name,
        "--region",
        var.aws_region
      ]
    }
  }
}

# VPC Module
module "vpc" {
  source = "./modules/vpc"

  name               = "${var.project_name}-${var.environment}"
  cidr               = var.vpc_cidr
  availability_zones  = var.availability_zones
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  database_subnet_cidrs = var.database_subnet_cidrs

  enable_nat_gateway = var.enable_nat_gateway
  single_nat_gateway = var.environment == "dev"

  tags = {
    Environment = var.environment
  }
}

# EKS Module
module "eks" {
  source = "./modules/eks"

  cluster_name    = "${var.project_name}-${var.environment}"
  cluster_version = var.kubernetes_version

  vpc_id          = module.vpc.vpc_id
  subnet_ids      = module.vpc.private_subnet_ids

  node_group_name = "${var.project_name}-node-group"
  instance_types  = var.eks_instance_types
  min_size        = var.eks_min_size
  max_size        = var.eks_max_size
  desired_size    = var.eks_desired_size

  tags = {
    Environment = var.environment
  }
}

# RDS PostgreSQL Module
module "rds" {
  source = "./modules/rds"

  identifier        = "${var.project_name}-${var.environment}"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = var.database_instance_class
  allocated_storage = var.database_storage
  storage_encrypted = true

  db_name  = var.database_name
  username = var.database_username
  password = var.database_password

  vpc_id             = module.vpc.vpc_id
  subnet_ids         = module.vpc.database_subnet_ids
  multi_az           = var.environment != "dev"
  publicly_accessible = false

  backup_retention_period = var.backup_retention_period
  backup_window          = var.backup_window
  maintenance_window     = var.maintenance_window

  performance_insights_enabled = var.environment != "dev"

  tags = {
    Environment = var.environment
  }
}

# ElastiCache Redis Module
module "elasticache" {
  source = "./modules/elasticache"

  cluster_id        = "${var.project_name}-${var.environment}"
  node_type         = var.redis_node_type
  num_cache_nodes   = var.environment == "dev" ? 1 : 2
  engine            = "redis"
  engine_version    = "7.0"
  port              = 6379

  vpc_id            = module.vpc.vpc_id
  subnet_ids        = module.vpc.private_subnet_ids
  security_group_id = module.vpc.security_group_id

  automatic_failover_enabled = var.environment != "dev"
  multi_az_enabled           = var.environment != "dev"

  tags = {
    Environment = var.environment
  }
}

# Application Load Balancer Module
module "alb" {
  source = "./modules/alb"

  name       = "${var.project_name}-${var.environment}"
  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.public_subnet_ids

  security_group_id = module.vpc.security_group_id

  certificate_arn = var.ssl_certificate_arn

  tags = {
    Environment = var.environment
  }
}

# CloudFront CDN Module
module "cloudfront" {
  source = "./modules/cloudfront"

  distribution_comment = "Parts Business Finder - ${var.environment}"
  origin_domain_name   = module.alb.dns_name
  origin_id            = "${var.project_name}-${var.environment}-alb"

  certificate_arn = var.ssl_certificate_arn

  enabled = var.environment != "dev"

  tags = {
    Environment = var.environment
  }
}

# S3 Module for file storage
module "s3" {
  source = "./modules/s3"

  bucket_name = "${var.project_name}-${var.environment}-files"
  
  versioning_enabled = var.environment != "dev"
  
  lifecycle_rules = {
    abort_incomplete_multipart_upload_days = 7
    noncurrent_version_expiration_days    = 90
  }

  tags = {
    Environment = var.environment
  }
}

# ECR Module for Docker registry
module "ecr" {
  source = "./modules/ecr"

  repository_name = "parts-finder-api"

  image_tag_mutability = "MUTABLE"
  scan_on_push         = true

  lifecycle_policy = {
    untagged_image_retention_days = 1
    tagged_image_count           = 10
  }

  tags = {
    Environment = var.environment
  }
}

# CloudWatch Alarms Module
module "cloudwatch_alarms" {
  source = "./modules/cloudwatch-alarms"

  alarm_prefix = "${var.project_name}-${var.environment}"

  alb_arn_suffix          = module.alb.arn_suffix
  rds_instance_identifier = module.rds.instance_identifier
  elasticache_cluster_id  = module.elasticache.cluster_id

  tags = {
    Environment = var.environment
  }
}

# Route53 Module for DNS
module "route53" {
  source = "./modules/route53"

  domain_name = var.domain_name

  api_records = {
    production = {
      name    = "api"
      type    = "A"
      alias   = true
      target  = module.cloudfront.domain_name
    }
    staging = {
      name    = "api-staging"
      type    = "CNAME"
      target  = module.alb.dns_name
    }
  }

  tags = {
    Environment = var.environment
  }
}

# Outputs
output "vpc_id" {
  description = "VPC ID"
  value       = module.vpc.vpc_id
}

output "eks_cluster_endpoint" {
  description = "EKS cluster endpoint"
  value       = module.eks.cluster_endpoint
}

output "eks_cluster_name" {
  description = "EKS cluster name"
  value       = module.eks.cluster_name
}

output "rds_endpoint" {
  description = "RDS endpoint"
  value       = module.rds.endpoint
  sensitive   = true
}

output "elasticache_endpoint" {
  description = "ElastiCache endpoint"
  value       = module.elasticache.endpoint
  sensitive   = true
}

output "alb_dns_name" {
  description = "ALB DNS name"
  value       = module.alb.dns_name
}

output "cloudfront_domain_name" {
  description = "CloudFront domain name"
  value       = module.cloudfront.domain_name
}

output "ecr_repository_url" {
  description = "ECR repository URL"
  value       = module.ecr.repository_url
}
