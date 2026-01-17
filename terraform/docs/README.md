# 2026-Parts-Business-Finder — Terraform (Phase 6.3)

This directory contains production-grade Infrastructure as Code for provisioning the platform infrastructure.

## Quick start (AWS)

Prereqs:
- Terraform >= 1.5
- AWS CLI configured
- kubectl (optional)

```bash
cd terraform
./scripts/init.sh dev
./scripts/plan.sh dev
./scripts/apply.sh dev
```

## Environments
- `environments/dev.tfvars`
- `environments/staging.tfvars`
- `environments/production.tfvars`

Use:

```bash
terraform plan -var-file=environments/production.tfvars
```

## Two-step apply for Kubernetes provider resources
This repo optionally manages Kubernetes resources (e.g., `aws-auth`) and can optionally `kubectl apply` the Phase 6.2 manifests.

1) First apply: create AWS infrastructure (EKS/RDS/Redis/VPC/etc.)
2) Second apply: set `enable_kubernetes_provider=true` and `manage_aws_auth=true` (and optionally `apply_k8s_manifests=true`).

## State
Remote state is configured for S3 + DynamoDB in `backend.tf`. See `state-management.md`.
