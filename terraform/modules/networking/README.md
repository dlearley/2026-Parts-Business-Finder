# networking module (AWS)

Creates:
- VPC, subnets (public/private/database) across 3 AZs
- IGW + NAT gateways
- Route tables and associations
- Security groups for Kubernetes nodes, RDS, Redis, and ALB
- Optional VPC flow logs (default: enabled, REJECT traffic only)

## Inputs
- `vpc_cidr`, `public_subnet_cidrs`, `private_subnet_cidrs`, `database_subnet_cidrs`
- `cluster_name` (optional) for EKS subnet tagging

## Outputs
- VPC and subnet IDs
- NAT gateway public IPs
- Security group IDs
