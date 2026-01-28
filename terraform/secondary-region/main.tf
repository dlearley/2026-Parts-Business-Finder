# Terraform Configuration for Secondary Region (us-west-2) - Hot Standby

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
    key    = "secondary-region/terraform.tfstate"
    region = "us-west-2"
    encrypt = true
  }
}

provider "aws" {
  region = var.secondary_region
  
  default_tags {
    tags = {
      Environment = var.environment
      Region      = var.secondary_region
      Project     = "BC-DR-Implementation"
      Role        = "hot-standby"
      ManagedBy   = "Terraform"
    }
  }
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

data "aws_region" "current" {}

# Variables (inherits from primary region)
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
  default     = "bc-dr-secondary-cluster"
}

# Secondary region uses smaller node groups since it's standby
variable "node_groups" {
  description = "EKS node groups configuration for secondary region"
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
    standby = {
      instance_types = ["m5.large", "m5.xlarge"]
      capacity_type  = "ON_DEMAND"
      scaling_config = {
        desired_size = 2  # Smaller cluster for standby
        max_size     = 6
        min_size     = 1
      }
      k8s_labels = {
        Environment = "production"
        Region      = "secondary"
        NodeType    = "standby"
      }
      taints = [{
        key    = "standby"
        value  = "true"
        effect = "NO_SCHEDULE"
      }]
    }
    database_standby = {
      instance_types = ["r5.large", "r5.xlarge"]
      capacity_type  = "ON_DEMAND"
      scaling_config = {
        desired_size = 1  # Minimal database standby capacity
        max_size     = 3
        min_size     = 1
      }
      k8s_labels = {
        Environment = "production"
        Region      = "secondary"
        NodeType    = "database-standby"
      }
      taints = [{
        key    = "database-standby"
        value  = "true"
        effect = "NO_SCHEDULE"
      }]
    }
    monitoring = {
      instance_types = ["t3.medium"]
      capacity_type  = "SPOT"
      scaling_config = {
        desired_size = 1
        max_size     = 3
        min_size     = 1
      }
      k8s_labels = {
        Environment = "production"
        Region      = "secondary"
        NodeType    = "monitoring"
      }
      taints = []
    }
  }
}

variable "database_standby_config" {
  description = "RDS database standby configuration"
  type = object({
    instance_class      = string
    allocated_storage   = number
    storage_type       = string
    backup_retention   = number
    backup_window      = string
    storage_encrypted  = bool
    deletion_protection = bool
  })
  
  default = {
    instance_class      = "db.r5.large"  # Same size as primary for fast failover
    allocated_storage   = 100
    storage_type       = "gp3"
    backup_retention   = 7  # Shorter retention for standby
    backup_window      = "03:00-04:00"
    storage_encrypted  = true
    deletion_protection = true
  }
}

variable "redis_standby_config" {
  description = "ElastiCache Redis standby configuration"
  type = object({
    node_type              = string
    num_cache_nodes        = number
    parameter_group_name   = string
    port                  = number
    engine_version        = string
    snapshot_retention_limit = number
    snapshot_window       = string
  })
  
  default = {
    node_type              = "cache.r6g.large"
    num_cache_nodes        = 3  # Same as primary for consistency
    parameter_group_name   = "default.redis7"
    port                  = 6379
    engine_version        = "7.0"
    snapshot_retention_limit = 3  # Shorter retention for standby
    snapshot_window       = "03:00-05:00"
  }
}

# Cross-region VPC peering for database replication
resource "aws_vpc_peering_connection" "primary_secondary" {
  peer_region = var.primary_region
  peer_vpc_id = data.terraform_remote_state.primary.outputs.vpc_id
  vpc_id      = module.vpc.vpc_id

  auto_accept = false

  tags = {
    Name = "${var.cluster_name}-primary-secondary-peering"
    Environment = var.environment
  }
}

# Data source for primary region state
data "terraform_remote_state" "primary" {
  backend = "s3"
  config = {
    bucket = "bc-dr-terraform-state"
    key    = "primary-region/terraform.tfstate"
    region = var.primary_region
  }
}

# VPC Configuration for Secondary Region
module "vpc" {
  source = "terraform-aws-modules/vpc/aws"
  version = "5.0.0"

  name = "${var.cluster_name}-vpc"
  cidr = "10.1.0.0/16"  # Different CIDR from primary

  azs             = slice(data.aws_availability_zones.available.names, 0, 3)
  private_subnets = ["10.1.1.0/24", "10.1.2.0/24", "10.1.3.0/24"]
  public_subnets  = ["10.1.101.0/24", "10.1.102.0/24", "10.1.103.0/24"]
  database_subnets = ["10.1.201.0/24", "10.1.202.0/24", "10.1.203.0/24"]

  enable_nat_gateway   = true
  enable_vpn_gateway   = false
  enable_dns_hostnames = true
  enable_dns_support   = true

  create_database_subnet_group = true
  database_subnet_group_name    = "${var.cluster_name}-db-subnet-group"

  # Security Groups
  create_security_group = true
  enable_flow_log       = true

  tags = {
    Name = "${var.cluster_name}-vpc"
  }
}

# VPC Endpoints for S3 access (important for backup replication)
resource "aws_vpc_endpoint" "s3" {
  vpc_id       = module.vpc.vpc_id
  service_name = "com.amazonaws.${var.secondary_region}.s3"
  route_table_ids = concat(
    module.vpc.private_route_table_ids,
    module.vpc.public_route_table_ids
  )

  tags = {
    Name = "${var.cluster_name}-s3-endpoint"
    Environment = var.environment
  }
}

# EKS Cluster - Standby Mode
module "eks" {
  source = "terraform-aws-modules/eks/aws"
  version = "19.15.0"

  cluster_name    = var.cluster_name
  cluster_version = "1.28"  # Same version as primary

  vpc_id                         = module.vpc.vpc_id
  subnet_ids                     = module.vpc.private_subnets
  cluster_endpoint_public_access = true

  # EKS Add-ons
  cluster_addons = {
    coredns = {
      most_recent = true
    }
    kube-proxy = {
      most_recent = true
    }
    vpc-cni = {
      most_recent = true
    }
    aws-ebs-csi-driver = {
      most_recent = true
    }
    aws-efs-csi-driver = {
      most_recent = true
    }
  }

  # Cluster tags for standby identification
  tags = {
    Environment = var.environment
    Role       = "hot-standby"
  }
}

# EKS Node IAM Role
data "aws_iam_policy_document" "eks_assume_role_policy" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "eks_node_group_role" {
  name = "${var.cluster_name}-node-group-role"
  assume_role_policy = data.aws_iam_policy_document.eks_assume_role_policy.json

  tags = {
    Environment = var.environment
    Role        = "hot-standby"
  }
}

resource "aws_iam_role_policy_attachment" "eks_node_group_amazon_eks_worker_node_policy" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy"
  role       = aws_iam_role.eks_node_group_role.name
}

resource "aws_iam_role_policy_attachment" "eks_node_group_amazon_eks_cni_policy" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy"
  role       = aws_iam_role.eks_node_group_role.name
}

resource "aws_iam_role_policy_attachment" "eks_node_group_amazon_ec2_container_registry_readonly" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
  role       = aws_iam_role.eks_node_group_role.name
}

resource "aws_iam_role_policy_attachment" "eks_node_group_amazon_ebs_csi_driver_policy" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonEBSCSIDriverPolicy"
  role       = aws_iam_role.eks_node_group_role.name
}

# EKS Managed Node Groups for Standby
resource "aws_eks_node_group" "managed_node_groups" {
  for_each = var.node_groups

  cluster_name    = module.eks.cluster_name
  node_group_name = each.key
  node_role       = aws_iam_role.eks_node_group_role.arn
  subnet_ids      = module.vpc.private_subnets

  instance_types = each.value.instance_types
  capacity_type  = each.value.capacity_type

  scaling_config {
    desired_size = each.value.scaling_config.desired_size
    max_size     = each.value.scaling_config.max_size
    min_size     = each.value.scaling_config.min_size
  }

  labels = each.value.k8s_labels

  dynamic "taint" {
    for_each = each.value.taints
    content {
      key    = taint.value.key
      value  = taint.value.value
      effect = taint.value.effect
    }
  }

  # Update configuration
  update_config {
    max_unavailable_percentage = 10
  }

  # Encryption configuration
  encryption_config {
    provider {
      key_arn = aws_kms_key.eks.arn
    }
    resources = ["secrets"]
  }

  tags = {
    Environment = var.environment
    NodeGroup  = each.key
    Role       = "hot-standby"
  }
}

# KMS Key for EKS Encryption
resource "aws_kms_key" "eks" {
  description             = "EKS cluster encryption key - Secondary"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-eks-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "eks" {
  name          = "alias/${var.cluster_name}-eks"
  target_key_id = aws_kms_key.eks.key_id
}

# Database Standby - RDS Cross-Region Read Replica
resource "aws_db_instance" "standby_replica" {
  identifier = "${var.cluster_name}-db-standby"

  # Source from primary region
  replicate_source_db = data.terraform_remote_state.primary.outputs.database_cluster_id

  # Network
  publicly_accessible = false
  vpc_security_group_ids = [aws_security_group.rds_standby.id]
  db_subnet_group_name   = aws_db_subnet_group.standby.name

  # Instance configuration
  instance_class     = var.database_standby_config.instance_class
  allocated_storage  = var.database_standby_config.allocated_storage
  storage_type      = var.database_standby_config.storage_type
  storage_encrypted = var.database_standby_config.storage_encrypted
  kms_key_id        = aws_kms_key.rds_standby.arn

  # Backup configuration
  backup_retention_period = var.database_standby_config.backup_retention
  backup_window          = var.database_standby_config.backup_window

  # Monitoring
  monitoring_interval = 60
  monitoring_role_arn = aws_iam_role.rds_standby_monitoring.arn

  # Performance Insights
  enable_performance_insights = true
  performance_insights_kms_key_id = aws_kms_key.rds_standby.arn

  # Deletion protection
  deletion_protection = var.database_standby_config.deletion_protection

  tags = {
    Name = "${var.cluster_name}-db-standby"
    Environment = var.environment
    Role       = "hot-standby"
    Type       = "cross-region-replica"
  }
}

# RDS Standby Subnet Group
resource "aws_db_subnet_group" "standby" {
  name       = "${var.cluster_name}-db-standby-subnet-group"
  subnet_ids = module.vpc.database_subnets

  tags = {
    Name = "${var.cluster_name}-db-standby-subnet-group"
    Environment = var.environment
  }
}

# RDS Standby Security Group
resource "aws_security_group" "rds_standby" {
  name        = "${var.cluster_name}-rds-standby-sg"
  description = "Security group for RDS standby database"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    cidr_blocks = concat(module.vpc.private_subnets_cidr_blocks, [module.vpc.vpc_cidr_block])
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.cluster_name}-rds-standby-sg"
    Environment = var.environment
  }
}

# KMS Key for RDS Standby
resource "aws_kms_key" "rds_standby" {
  description             = "RDS standby encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-rds-standby-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "rds_standby" {
  name          = "alias/${var.cluster_name}-rds-standby"
  target_key_id = aws_kms_key.rds_standby.key_id
}

# RDS Standby Monitoring IAM Role
data "aws_iam_policy_document" "rds_standby_monitoring_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["monitoring.rds.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "rds_standby_monitoring" {
  name = "${var.cluster_name}-rds-standby-monitoring"
  assume_role_policy = data.aws_iam_policy_document.rds_standby_monitoring_assume_role.json
}

resource "aws_iam_role_policy_attachment" "rds_standby_enhanced_monitoring" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
  role       = aws_iam_role.rds_standby_monitoring.name
}

# ElastiCache Redis Standby - Cross-region replication
resource "aws_elasticache_replication_group" "redis_standby" {
  replication_group_id       = "${var.cluster_name}-redis-standby"
  description                = "Redis standby cluster for ${var.cluster_name}"

  port                       = var.redis_standby_config.port
  parameter_group_name       = var.redis_standby_config.parameter_group_name
  node_type                 = var.redis_standby_config.node_type

  num_cache_clusters         = var.redis_standby_config.num_cache_nodes
  automatic_failover_enabled = false  # Disabled for cross-region standby
  multi_az_enabled          = false  # Disabled for cross-region

  engine_version            = var.redis_standby_config.engine_version

  subnet_group_name         = aws_elasticache_subnet_group.redis_standby.name
  security_group_ids       = [aws_security_group.redis_standby.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                = random_password.redis_standby_auth_token.result
  kms_key_id               = aws_kms_key.redis_standby.arn

  snapshot_retention_limit = var.redis_standby_config.snapshot_retention_limit
  snapshot_window         = var.redis_standby_config.snapshot_window

  # Cross-region replication configuration
  replication_group_description = "Cross-region standby for ${data.terraform_remote_state.primary.outputs.redis_replication_group_id}"

  tags = {
    Name = "${var.cluster_name}-redis-standby"
    Environment = var.environment
    Role = "hot-standby"
    PrimaryCluster = data.terraform_remote_state.primary.outputs.redis_replication_group_id
  }
}

# Redis Standby Subnet Group
resource "aws_elasticache_subnet_group" "redis_standby" {
  name       = "${var.cluster_name}-redis-standby-subnet-group"
  subnet_ids = module.vpc.private_subnets
}

# Redis Standby Security Group
resource "aws_security_group" "redis_standby" {
  name        = "${var.cluster_name}-redis-standby-sg"
  description = "Security group for Redis standby cluster"
  vpc_id      = module.vpc.vpc_id

  ingress {
    from_port   = 6379
    to_port     = 6379
    protocol    = "tcp"
    cidr_blocks = concat(module.vpc.private_subnets_cidr_blocks, [module.vpc.vpc_cidr_block])
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.cluster_name}-redis-standby-sg"
    Environment = var.environment
  }
}

# KMS Key for Redis Standby
resource "aws_kms_key" "redis_standby" {
  description             = "Redis standby encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-redis-standby-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "redis_standby" {
  name          = "alias/${var.cluster_name}-redis-standby"
  target_key_id = aws_kms_key.redis_standby.key_id
}

# Random auth token for Redis Standby
resource "random_password" "redis_standby_auth_token" {
  length  = 32
  special = false
}

# Backup Storage for Secondary Region
resource "aws_s3_bucket" "backup_replica" {
  bucket = "${var.cluster_name}-backup-replica-${random_string.secondary_bucket_suffix.result}"
  
  tags = {
    Name = "${var.cluster_name}-backup-replica"
    Environment = var.environment
    BackupType = "replica"
    Region = var.secondary_region
  }
}

resource "random_string" "secondary_bucket_suffix" {
  length  = 8
  special = false
  upper   = false
}

# S3 Bucket Versioning for Replica
resource "aws_s3_bucket_versioning" "backup_replica" {
  bucket = aws_s3_bucket.backup_replica.id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket Encryption for Replica
resource "aws_s3_bucket_server_side_encryption_configuration" "backup_replica" {
  bucket = aws_s3_bucket.backup_replica.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "aws:kms"
      kms_master_key_id = aws_kms_key.s3_backup_standby.arn
    }
  }
}

# S3 Bucket Lifecycle for Replica
resource "aws_s3_bucket_lifecycle_configuration" "backup_replica" {
  bucket = aws_s3_bucket.backup_replica.id

  rule {
    id     = "replica_backup_retention"
    status = "Enabled"

    expiration {
      days = 365 # Keep replicas for 1 year
    }

    transitions {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transitions {
      days          = 90
      storage_class = "GLACIER"
    }
  }
}

# S3 Bucket Public Access Block for Replica
resource "aws_s3_bucket_public_access_block" "backup_replica" {
  bucket                  = aws_s3_bucket.backup_replica.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# KMS Key for S3 Backup Standby
resource "aws_kms_key" "s3_backup_standby" {
  description             = "S3 backup encryption key - Secondary"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-s3-backup-standby-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "s3_backup_standby" {
  name          = "alias/${var.cluster_name}-s3-backup-standby"
  target_key_id = aws_kms_key.s3_backup_standby.key_id
}

# Route53 Health Check for Failover
resource "aws_route53_health_check" "primary_region_failover" {
  fqdn              = "api.${var.environment}.company.com"
  port              = 443
  type              = "HTTPS"
  resource_path     = "/health"
  failure_threshold = 3
  request_interval  = 30

  tags = {
    Name = "${var.cluster_name}-primary-health-check"
    Environment = var.environment
  }
}

# CloudWatch Log Group for Standby Monitoring
resource "aws_cloudwatch_log_group" "standby_monitoring" {
  name              = "/aws/standby-monitoring/${var.cluster_name}"
  retention_in_days = 90
  kms_key_id       = aws_kms_key.cloudwatch_standby.arn
}

# KMS Key for CloudWatch Standby
resource "aws_kms_key" "cloudwatch_standby" {
  description             = "CloudWatch encryption key - Secondary"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-cloudwatch-standby-kms"
    Environment = var.environment
  }
}

# Lambda Function for Automated Failover (placeholder)
resource "aws_lambda_function" "automated_failover" {
  filename         = "automation/failover-handler.zip"
  function_name    = "${var.cluster_name}-automated-failover"
  role            = aws_iam_role.lambda_failover.arn
  handler         = "index.handler"
  runtime         = "python3.9"
  timeout         = 300
  memory_size     = 256

  environment {
    variables = {
      PRIMARY_REGION = var.primary_region
      SECONDARY_REGION = var.secondary_region
      CLUSTER_NAME = var.cluster_name
    }
  }

  tags = {
    Environment = var.environment
    Function    = "automated-failover"
  }
}

# IAM Role for Lambda Failover
data "aws_iam_policy_document" "lambda_failover_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda_failover" {
  name = "${var.cluster_name}-lambda-failover-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_failover_assume_role.json
}

resource "aws_iam_role_policy_attachment" "lambda_failover_basic" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
  role       = aws_iam_role.lambda_failover.name
}

resource "aws_iam_role_policy" "lambda_failover" {
  name   = "${var.cluster_name}-lambda-failover-policy"
  role   = aws_iam_role.lambda_failover.id
  policy = data.aws_iam_policy_document.lambda_failover_policy.json
}

data "aws_iam_policy_document" "lambda_failover_policy" {
  statement {
    actions = [
      "rds:DescribeDBInstances",
      "rds:DescribeDBClusters",
      "rds:FailoverDBCluster",
      "rds:ModifyDBInstance",
      "rds:PromoteReadReplica"
    ]
    resources = ["*"]
  }

  statement {
    actions = [
      "elasticache:DescribeReplicationGroups",
      "elasticache:FailoverPrimaryCluster"
    ]
    resources = ["*"]
  }

  statement {
    actions = [
      "route53:ChangeResourceRecordSets"
    ]
    resources = ["arn:aws:route53:::hostedzone/*"]
  }

  statement {
    actions = [
      "logs:CreateLogGroup",
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]
    resources = ["*"]
  }
}

# Outputs
output "secondary_region_outputs" {
  value = {
    vpc_id = module.vpc.vpc_id
    vpc_cidr = module.vpc.vpc_cidr_block
    private_subnet_ids = module.vpc.private_subnets
    public_subnet_ids = module.vpc.public_subnets
    database_subnet_ids = module.vpc.database_subnets
    eks_cluster_name = module.eks.cluster_name
    eks_cluster_endpoint = module.eks.cluster_endpoint
    eks_cluster_security_group_id = module.eks.cluster_security_group_id
    database_standby_endpoint = aws_db_instance.standby_replica.endpoint
    database_standby_port = aws_db_instance.standby_replica.port
    redis_standby_endpoint = aws_elasticache_replication_group.redis_standby.primary_endpoint_address
    redis_standby_port = aws_elasticache_replication_group.redis_standby.port
    backup_replica_bucket = aws_s3_bucket.backup_replica.bucket
    health_check_id = aws_route53_health_check.primary_region_failover.id
    vpc_peering_connection_id = aws_vpc_peering_connection.primary_secondary.id
  }
}