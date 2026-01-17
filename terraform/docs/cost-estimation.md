# Cost estimation

Costs vary significantly by environment.

## Primary drivers
- EKS worker nodes (EC2)
- RDS instance size + Multi-AZ
- ElastiCache node size + replicas
- NAT gateways (per AZ)

## Tools
- `infracost breakdown --path terraform/`
- AWS Pricing Calculator

## Optimization tips
- Use smaller instance classes in dev
- Use spot node groups where possible
- Reduce NAT gateways in non-production (not currently parameterized)
- Consider Reserved Instances / Savings Plans for production
