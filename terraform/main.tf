locals {
  name_prefix = "parts-finder"
  cluster_name = "${local.name_prefix}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Environment = var.environment
    }
  )
}

data "aws_caller_identity" "current" {}

data "aws_partition" "current" {}

locals {
  app_bucket_name = "${local.name_prefix}-${var.environment}-${data.aws_caller_identity.current.account_id}"
  app_bucket_arn  = "arn:${data.aws_partition.current.partition}:s3:::${local.app_bucket_name}"
}

module "networking" {
  source = "./modules/networking"

  environment  = var.environment
  region       = var.region
  vpc_cidr     = var.vpc_cidr
  cluster_name = local.cluster_name
  tags         = local.tags
}

module "kubernetes" {
  source     = "./modules/kubernetes"
  depends_on = [module.networking]

  environment                = var.environment
  region                     = var.region
  cluster_name               = local.cluster_name
  cluster_version            = var.cluster_version
  vpc_id                     = module.networking.vpc_id
  private_subnet_ids         = module.networking.private_subnet_ids
  public_subnet_ids          = module.networking.public_subnet_ids
  kubernetes_nodes_sg_id     = module.networking.kubernetes_nodes_security_group_id
  cluster_service_ipv4_cidr  = "172.20.0.0/16"

  min_size     = var.cluster_min_size
  max_size     = var.cluster_max_size
  desired_size = var.cluster_desired_size

  tags = local.tags
}

module "database" {
  source     = "./modules/database"
  depends_on = [module.networking]

  environment = var.environment
  region      = var.region
  vpc_id      = module.networking.vpc_id

  db_subnet_ids      = module.networking.database_subnet_ids
  security_group_id  = module.networking.rds_security_group_id

  database_name        = "parts_finder"
  username             = var.database_username
  instance_class       = var.database_instance_class
  allocated_storage_gb = var.database_allocated_storage

  tags = local.tags
}

module "cache" {
  source     = "./modules/cache"
  depends_on = [module.networking]

  environment = var.environment
  region      = var.region
  vpc_id      = module.networking.vpc_id

  subnet_ids        = module.networking.private_subnet_ids
  security_group_id = module.networking.redis_security_group_id

  node_type = var.redis_node_type

  tags = local.tags
}

module "iam" {
  source     = "./modules/iam"
  depends_on = [module.kubernetes]

  environment = var.environment
  region      = var.region

  oidc_provider_arn = module.kubernetes.oidc_provider_arn
  oidc_provider_url = module.kubernetes.oidc_provider_url

  bucket_name = local.app_bucket_name
  bucket_arn  = local.app_bucket_arn

  k8s_namespace = var.k8s_namespace

  admin_principal_arns = var.admin_principal_arns

  db_secret_arn    = module.database.db_secret_arn
  redis_secret_arn = module.cache.redis_secret_arn

  node_role_arn = module.kubernetes.node_role_arn

  tags = local.tags
}

module "storage" {
  source     = "./modules/storage"
  depends_on = [module.iam]

  environment = var.environment
  region      = var.region

  bucket_name         = local.app_bucket_name
  logging_bucket_name = "${local.app_bucket_name}-logs"

  allowed_role_arns = values(module.iam.irsa_role_arns)

  tags = local.tags
}

module "monitoring" {
  source     = "./modules/monitoring"
  depends_on = [module.kubernetes, module.database, module.cache]

  environment = var.environment
  region      = var.region

  cluster_name                 = module.kubernetes.cluster_name
  rds_instance_identifier      = module.database.db_instance_identifier
  redis_replication_group_id   = module.cache.replication_group_id

  enable_monitoring = var.enable_monitoring

  tags = local.tags
}

module "dns" {
  source     = "./modules/dns"
  depends_on = [module.kubernetes]

  environment = var.environment
  region      = var.region

  domain_name         = var.domain_name
  create_hosted_zone  = var.create_route53_zone
  hosted_zone_id      = var.route53_zone_id

  alb_dns_name = var.alb_dns_name
  alb_zone_id  = var.alb_zone_id

  create_dns_records = var.create_dns_records

  tags = local.tags
}

# Optional: configure Kubernetes/Helm providers (run a second apply after cluster creation)

data "aws_eks_cluster" "this" {
  count = var.enable_kubernetes_provider ? 1 : 0

  name       = module.kubernetes.cluster_name
  depends_on = [module.kubernetes]
}

data "aws_eks_cluster_auth" "this" {
  count = var.enable_kubernetes_provider ? 1 : 0

  name       = module.kubernetes.cluster_name
  depends_on = [module.kubernetes]
}

provider "kubernetes" {
  host                   = var.enable_kubernetes_provider ? data.aws_eks_cluster.this[0].endpoint : ""
  cluster_ca_certificate = var.enable_kubernetes_provider ? base64decode(data.aws_eks_cluster.this[0].certificate_authority[0].data) : ""
  token                  = var.enable_kubernetes_provider ? data.aws_eks_cluster_auth.this[0].token : ""
}

provider "helm" {
  kubernetes {
    host                   = var.enable_kubernetes_provider ? data.aws_eks_cluster.this[0].endpoint : ""
    cluster_ca_certificate = var.enable_kubernetes_provider ? base64decode(data.aws_eks_cluster.this[0].certificate_authority[0].data) : ""
    token                  = var.enable_kubernetes_provider ? data.aws_eks_cluster_auth.this[0].token : ""
  }
}

resource "kubernetes_config_map_v1_data" "aws_auth" {
  count = var.manage_aws_auth ? 1 : 0

  metadata {
    name      = "aws-auth"
    namespace = "kube-system"
  }

  data = {
    mapRoles = yamlencode([
      {
        rolearn  = module.kubernetes.node_role_arn
        username = "system:node:{{EC2PrivateDNSName}}"
        groups   = ["system:bootstrappers", "system:nodes"]
      },
      {
        rolearn  = module.iam.admin_role_arn
        username = "admin"
        groups   = ["system:masters"]
      }
    ])
  }

  force = true
}

resource "null_resource" "kubectl_apply" {
  count      = var.apply_k8s_manifests ? 1 : 0
  depends_on = [module.kubernetes]

  provisioner "local-exec" {
    command = "aws eks update-kubeconfig --name ${module.kubernetes.cluster_name} --region ${var.region} --kubeconfig ./kubeconfig-${var.environment} && KUBECONFIG=./kubeconfig-${var.environment} kubectl apply -k ${var.k8s_kustomize_path}"
  }
}
