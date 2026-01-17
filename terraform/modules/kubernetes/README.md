# kubernetes module (AWS EKS)

Creates:
- EKS cluster with control-plane logging enabled
- KMS key for secrets encryption
- Managed node groups (on-demand + spot)
- OIDC provider for IRSA

## Notes
- Spot node group "capacity rebalancing" is an Auto Scaling Group feature; EKS managed node groups do not expose all ASG knobs directly. If strict ASG tuning is required, migrate the spot group to a self-managed ASG/launch template.

## Outputs
- Cluster name/endpoint/CA
- Node role ARN
- Node group IDs
- OIDC provider ARN/URL
