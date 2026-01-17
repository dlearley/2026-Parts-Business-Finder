# Troubleshooting

## Terraform init fails (backend)
- Ensure AWS credentials are configured
- Ensure the backend bucket and DynamoDB lock table exist
- Run: `./scripts/init.sh <env>`

## EKS Kubernetes provider errors
- Run a first apply with `enable_kubernetes_provider=false`
- Then set `enable_kubernetes_provider=true` and re-apply

## Route53 alias record errors
- Ensure you provide the ALB DNS name and hosted zone ID from the ingress controller / AWS Load Balancer Controller

## State locking
If a lock is stuck:
- Check the DynamoDB table entry for the lock
- Ensure no other applies are running
