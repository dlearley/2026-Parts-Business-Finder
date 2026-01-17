locals {
  name_prefix = "parts-finder-${var.environment}"

  oidc_issuer_hostpath = replace(var.oidc_provider_url, "https://", "")

  secret_arns = compact([
    var.db_secret_arn,
    var.redis_secret_arn
  ])
}

locals {
  service_accounts = {
    api    = "parts-finder-api"
    worker = "parts-finder-worker"
    backup = "parts-finder-backup"
  }
}

data "aws_iam_policy_document" "irsa_assume" {
  for_each = local.service_accounts

  statement {
    effect = "Allow"

    principals {
      type        = "Federated"
      identifiers = [var.oidc_provider_arn]
    }

    actions = ["sts:AssumeRoleWithWebIdentity"]

    condition {
      test     = "StringEquals"
      variable = "${local.oidc_issuer_hostpath}:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "${local.oidc_issuer_hostpath}:sub"
      values   = ["system:serviceaccount:${var.k8s_namespace}:${each.value}"]
    }
  }
}

resource "aws_iam_role" "irsa" {
  for_each = local.service_accounts

  name               = "${local.name_prefix}-${each.value}"
  assume_role_policy = data.aws_iam_policy_document.irsa_assume[each.key].json

  tags = var.tags
}

data "aws_iam_policy_document" "api_policy" {
  statement {
    effect = "Allow"
    actions = [
      "s3:ListBucket"
    ]
    resources = [var.bucket_arn]
  }

  statement {
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject"
    ]
    resources = ["${var.bucket_arn}/*"]
  }

  dynamic "statement" {
    for_each = length(local.secret_arns) > 0 ? [1] : []
    content {
      effect = "Allow"
      actions = [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ]
      resources = local.secret_arns
    }
  }

  statement {
    effect = "Allow"
    actions = [
      "logs:CreateLogStream",
      "logs:PutLogEvents"
    ]
    resources = ["arn:aws:logs:*:*:log-group:/parts-finder/*"]
  }
}

resource "aws_iam_role_policy" "api" {
  role   = aws_iam_role.irsa["api"].id
  name   = "${local.name_prefix}-api"
  policy = data.aws_iam_policy_document.api_policy.json
}

resource "aws_iam_role_policy" "worker" {
  role = aws_iam_role.irsa["worker"].id
  name = "${local.name_prefix}-worker"

  policy = data.aws_iam_policy_document.api_policy.json
}

resource "aws_iam_role_policy" "backup" {
  role = aws_iam_role.irsa["backup"].id
  name = "${local.name_prefix}-backup"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "rds:CreateDBSnapshot",
          "rds:DescribeDBSnapshots",
          "rds:CopyDBSnapshot",
          "rds:DeleteDBSnapshot"
        ]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "s3:ListBucket"
        ]
        Resource = var.bucket_arn
      },
      {
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:AbortMultipartUpload"
        ]
        Resource = "${var.bucket_arn}/*"
      }
    ]
  })
}

data "aws_iam_policy_document" "admin_assume" {
  statement {
    effect = "Allow"

    principals {
      type        = "AWS"
      identifiers = length(var.admin_principal_arns) > 0 ? var.admin_principal_arns : ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]
    }

    actions = ["sts:AssumeRole"]

    condition {
      test     = "Bool"
      variable = "aws:MultiFactorAuthPresent"
      values   = ["true"]
    }
  }
}

data "aws_caller_identity" "current" {}

resource "aws_iam_role" "admin" {
  name               = "${local.name_prefix}-admin"
  assume_role_policy = data.aws_iam_policy_document.admin_assume.json

  tags = var.tags
}

resource "aws_iam_policy" "admin" {
  name        = "${local.name_prefix}-admin"
  description = "Admin permissions to manage EKS and related infrastructure"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "eks:*",
          "ec2:Describe*",
          "autoscaling:Describe*",
          "elasticloadbalancing:Describe*",
          "iam:GetRole",
          "iam:ListRoles",
          "iam:PassRole",
          "cloudwatch:*",
          "logs:*"
        ]
        Resource = "*"
      }
    ]
  })

  tags = var.tags
}

resource "aws_iam_role_policy_attachment" "admin" {
  role       = aws_iam_role.admin.name
  policy_arn = aws_iam_policy.admin.arn
}
