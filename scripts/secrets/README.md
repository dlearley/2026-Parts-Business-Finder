# Secrets Management

Secrets must not be stored in git.

## Storage

Use **AWS Secrets Manager** for production secrets:

- `parts-finder/db-url/<environment>`
- `parts-finder/jwt-secret/<environment>`
- `parts-finder/smtp-password/<environment>`

## Access Control

- Use least privilege IAM policies
- Separate roles for CI/CD, runtime (ECS task), and human operators
- Require MFA for console access

## Rotation

- Rotate critical secrets at least quarterly
- Rotate immediately after:
  - suspected exposure
  - employee offboarding
  - security incident

## Auditing

- Enable CloudTrail
- Review Secrets Manager access logs weekly
- Record break-glass access events

## Emergency / Break-glass

- Maintain a documented break-glass procedure
- Store emergency credentials in an approved vault
- Require post-event review and rotation
