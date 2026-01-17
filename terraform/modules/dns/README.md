# dns module (AWS Route53 + ACM)

Optionally creates:
- Route53 hosted zone (if `create_hosted_zone = true`)
- ACM wildcard certificate for `*.domain_name` with DNS validation
- Route53 alias records:
  - `api.<domain>`
  - `api-<env>.<domain>`

To create alias records you must provide the ALB DNS name and hosted zone ID (from the ingress controller / ALB).
