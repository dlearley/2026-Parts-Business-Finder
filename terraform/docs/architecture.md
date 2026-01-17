# Architecture overview

## AWS reference architecture

- **Networking**: VPC with public/private/database subnets across 3 AZs, IGW, NAT gateways, VPC flow logs.
- **Kubernetes**: EKS cluster (1.27+), managed node groups (on-demand + spot).
- **Database**: RDS PostgreSQL 16 (Multi-AZ) + optional read replica, backups, Performance Insights.
- **Cache**: ElastiCache Redis 7 replication group with TLS and auth token.
- **Storage**: S3 application bucket + access logging bucket; versioning + encryption + lifecycle.
- **IAM**: IRSA roles for service accounts, admin role with MFA requirement.
- **Monitoring**: CloudWatch log groups, dashboard, and SNS topic.
- **DNS/TLS**: Route53 records + ACM wildcard certificate (optional; requires ALB DNS/zone ID).

## Notes
- Kubernetes provider usage is intentionally gated behind `enable_kubernetes_provider` to avoid bootstrap issues in a single `terraform apply`.
- Multi-cloud support is scaffolded via providers and variables; the current implementation is AWS-first.
