# Main Terraform Configuration for Primary Region

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

data "aws_region" "current" {}

# VPC Configuration
module "vpc" {
  source = "terraform-aws-modules/vpc/aws"
  version = "5.0.0"

  name = "${var.cluster_name}-vpc"
  cidr = "10.0.0.0/16"

  azs             = slice(data.aws_availability_zones.available.names, 0, 3)
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]
  database_subnets = ["10.0.201.0/24", "10.0.202.0/24", "10.0.203.0/24"]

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

# EKS Cluster
module "eks" {
  source = "terraform-aws-modules/eks/aws"
  version = "19.15.0"

  cluster_name    = var.cluster_name
  cluster_version = "1.28"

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

  # Self-managed node groups
  self_managed_node_groups = {
    for group_name, group_config in var.node_groups : group_name => {
      name = "${var.cluster_name}-${group_name}"

      launch_template_name = "${var.cluster_name}-${group_name}"
      launch_template_version = "$Default"

      instance_types = group_config.instance_types
      capacity_type  = group_config.capacity_type

      # AMI
      ami_id = data.aws_ami.eks.id

      # Security
      bootstrap_extra_args = "--kubelet-extra-args '--node-labels=eks.amazonaws.com/nodegroup=${group_name},eks.amazonaws.com/node-iam=ec2-internal'"

      # Scaling
      desired_capacity = group_config.scaling_config.desired_size
      max_capacity     = group_config.scaling_config.max_size
      min_capacity     = group_config.scaling_config.min_size

      # Labels and taints
      k8s_labels = group_config.k8s_labels
      taints = group_config.taints

      # Networking
      subnet_ids = module.vpc.private_subnets
      target_group_arns = []

      # Storage
      disk_size = 100

      # EC2 configuration
      create_security_group = false
      vpc_security_group_ids = []

      tags = {
        Name = "${var.cluster_name}-${group_name}"
        Environment = var.environment
      }
    }
  }

  tags = {
    Environment = var.environment
  }
}

# EKS Node IAM Role and Policy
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

# EKS Managed Node Groups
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
  }
}

# KMS Key for EKS Encryption
resource "aws_kms_key" "eks" {
  description             = "EKS cluster encryption key"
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

# RDS Database Cluster
resource "aws_rds_cluster" "primary" {
  cluster_identifier      = "${var.cluster_name}-db-cluster"
  engine                 = var.database_config.engine
  engine_version         = var.database_config.engine_version
  database_name          = "maindb"
  master_username        = "postgres"
  master_password        = random_password.db_password.result
  backup_retention_period = var.database_config.backup_retention
  preferred_backup_window = var.database_config.backup_window
  preferred_maintenance_window = var.database_config.maintenance_window

  # Network
  vpc_security_group_ids = [aws_security_group.rds.id]
  db_subnet_group_name   = aws_db_subnet_group.main.name

  # Storage
  storage_type           = var.database_config.storage_type
  allocated_storage      = var.database_config.allocated_storage
  storage_encrypted      = var.database_config.storage_encrypted
  kms_key_id            = aws_kms_key.rds.arn

  # Multi-AZ
  multi_az = var.database_config.multi_az
  availability_zones = slice(data.aws_availability_zones.available.names, 0, 3)

  # Backup and maintenance
  copy_tags_to_snapshot = true
  deletion_protection   = var.database_config.deletion_protection
  enabled_cloudwatch_logs_exports = ["postgresql"]

  # Performance Insights
  enable_performance_insights = true
  performance_insights_kms_key_id = aws_kms_key.rds.arn

  tags = {
    Name = "${var.cluster_name}-db-cluster"
    Environment = var.environment
  }
}

# RDS Database Instance
resource "aws_rds_cluster_instance" "cluster_instances" {
  count = 2

  identifier         = "${var.cluster_name}-db-instance-${count.index}"
  cluster_identifier = aws_rds_cluster.primary.id
  instance_class     = var.database_config.instance_class
  engine            = aws_rds_cluster.primary.engine
  engine_version    = aws_rds_cluster.primary.engine_version

  # Monitoring
  monitoring_interval = 60
  monitoring_role_arn = aws_iam_role.rds_monitoring.arn

  # Performance Insights
  performance_insights_enabled = true
  performance_insights_kms_key_id = aws_kms_key.rds.arn

  # Tags
  tags = {
    Name = "${var.cluster_name}-db-instance-${count.index}"
    Environment = var.environment
  }
}

# RDS Subnet Group
resource "aws_db_subnet_group" "main" {
  name       = "${var.cluster_name}-db-subnet-group"
  subnet_ids = module.vpc.database_subnets

  tags = {
    Name = "${var.cluster_name}-db-subnet-group"
    Environment = var.environment
  }
}

# RDS Security Group
resource "aws_security_group" "rds" {
  name        = "${var.cluster_name}-rds-sg"
  description = "Security group for RDS database"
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
    Name = "${var.cluster_name}-rds-sg"
    Environment = var.environment
  }
}

# KMS Key for RDS
resource "aws_kms_key" "rds" {
  description             = "RDS encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-rds-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "rds" {
  name          = "alias/${var.cluster_name}-rds"
  target_key_id = aws_kms_key.rds.key_id
}

# Random password for database
resource "random_password" "db_password" {
  length  = 32
  special = true
}

# Store database password in AWS Secrets Manager
resource "aws_secretsmanager_secret" "db_password" {
  name                    = "${var.cluster_name}/database/password"
  description             = "Database master password"
  recovery_window_in_days = 30
  kms_key_id             = aws_kms_key.secretsmanager.arn
}

resource "aws_secretsmanager_secret_version" "db_password" {
  secret_id = aws_secretsmanager_secret.db_password.id
  secret_string = jsonencode({
    username = aws_rds_cluster.primary.master_username
    password = random_password.db_password.result
    engine   = aws_rds_cluster.primary.engine
    host     = aws_rds_cluster.primary.endpoint
    port     = aws_rds_cluster.primary.port
    dbname   = aws_rds_cluster.primary.database_name
  })
}

# RDS Monitoring IAM Role
data "aws_iam_policy_document" "rds_monitoring_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["monitoring.rds.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "rds_monitoring" {
  name = "${var.cluster_name}-rds-monitoring"
  assume_role_policy = data.aws_iam_policy_document.rds_monitoring_assume_role.json
}

resource "aws_iam_role_policy_attachment" "rds_enhanced_monitoring" {
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
  role       = aws_iam_role.rds_monitoring.name
}

# ElastiCache Redis Cluster
resource "aws_elasticache_subnet_group" "redis" {
  name       = "${var.cluster_name}-redis-subnet-group"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_elasticache_replication_group" "redis" {
  replication_group_id       = "${var.cluster_name}-redis"
  description                = "Redis cluster for ${var.cluster_name}"

  port                       = var.redis_config.port
  parameter_group_name       = var.redis_config.parameter_group_name
  node_type                 = var.redis_config.node_type

  num_cache_clusters         = var.redis_config.num_cache_nodes
  automatic_failover_enabled = var.redis_config.automatic_failover_enabled
  multi_az_enabled          = var.redis_config.multi_az_enabled

  engine_version            = var.redis_config.engine_version

  subnet_group_name         = aws_elasticache_subnet_group.redis.name
  security_group_ids        = [aws_security_group.redis.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auth_token                = random_password.redis_auth_token.result
  kms_key_id               = aws_kms_key.redis.arn

  snapshot_retention_limit = var.redis_config.snapshot_retention_limit
  snapshot_window         = var.redis_config.snapshot_window

  log_delivery_configuration {
    destination      = aws_cloudwatch_log_group.redis.name
    destination_type = "cloudwatch-logs"
    log_format      = "text"
    log_type        = "slow-log"
  }

  tags = {
    Name = "${var.cluster_name}-redis"
    Environment = var.environment
  }
}

# Redis Security Group
resource "aws_security_group" "redis" {
  name        = "${var.cluster_name}-redis-sg"
  description = "Security group for Redis cluster"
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
    Name = "${var.cluster_name}-redis-sg"
    Environment = var.environment
  }
}

# KMS Key for Redis
resource "aws_kms_key" "redis" {
  description             = "Redis encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-redis-kms"
    Environment = var.environment
  }
}

resource "aws_kms_alias" "redis" {
  name          = "alias/${var.cluster_name}-redis"
  target_key_id = aws_kms_key.redis.key_id
}

# Random auth token for Redis
resource "random_password" "redis_auth_token" {
  length  = 32
  special = false
}

# CloudWatch Log Group for Redis
resource "aws_cloudwatch_log_group" "redis" {
  name              = "/aws/elasticache/${var.cluster_name}-redis"
  retention_in_days = 30
  kms_key_id       = aws_kms_key.cloudwatch.arn
}

# KMS Key for Secrets Manager
resource "aws_kms_key" "secretsmanager" {
  description             = "Secrets Manager encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-secretsmanager-kms"
    Environment = var.environment
  }
}

# KMS Key for CloudWatch
resource "aws_kms_key" "cloudwatch" {
  description             = "CloudWatch encryption key"
  deletion_window_in_days = 30

  tags = {
    Name = "${var.cluster_name}-cloudwatch-kms"
    Environment = var.environment
  }
}

# EKS Data Sources
data "aws_ami" "eks" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["amazon-eks-node-${replace(module.eks.cluster_version, ".", "-")}-v*"]
  }

  filter {
    name   = "architecture"
    values = ["x86_64"]
  }
}