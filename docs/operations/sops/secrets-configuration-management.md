---
title: Secrets & Configuration Management SOP
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: high
---

# Secrets & Configuration Management SOP

## Purpose
Procedures for securely managing, rotating, and deploying sensitive information and system configurations.

## Secrets Rotation Procedures

### 1. Database Credentials
- **Frequency**: Every 90 days.
- **Procedure**:
  1. Create a new user in the database with identical permissions.
  2. Update Secrets Manager (e.g., AWS Secrets Manager or HashiCorp Vault) with new credentials.
  3. Perform a rolling restart of all services using the secret.
  4. Verify connectivity.
  5. Delete the old database user.

### 2. API Keys & Third-party Tokens
- Immediately rotate if leakage is suspected.
- Update via the CI/CD secret store or K8s Secrets.

## Environment Variable Updates
- All environment variables are managed via Terraform or `configmap.yaml`.
- To update:
  1. Modify `terraform/production.tfvars` or `k8s/overlays/production/configmap.yaml`.
  2. PR and Merge.
  3. Deploy.

## Certificate Renewal Processes
- **Managed Certificates**: Automated via AWS ACM or Let's Encrypt with Cert-manager.
- **Manual Certificates**:
  1. Generate CSR (Certificate Signing Request).
  2. Obtain signed certificate from CA.
  3. Update K8s secret:
     ```bash
     kubectl create secret tls cert-secret-name --cert=path/to/cert.crt --key=path/to/key.key --dry-run=client -o yaml | kubectl apply -f -
     ```

## Config Deployment Without Downtime
- Use **ConfigMaps** with rolling updates.
- Ensure the application supports hot-reloading or handles SIGTERM gracefully to allow a fresh pod to pick up new configs.
- Command to force restart:
  ```bash
  kubectl rollout restart deployment/api-service -n production
  ```

## Security Best Practices
- Never commit secrets to Version Control.
- Use `.gitignore` to exclude local `.env` files.
- Audit secret access logs monthly.
