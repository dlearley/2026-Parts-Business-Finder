# iam module (AWS)

Creates:
- IRSA roles for service accounts:
  - `parts-finder-api`
  - `parts-finder-worker`
  - `parts-finder-backup`
- Admin role with MFA requirement

The EKS node role is created in the `kubernetes` module and passed into this module; it is output again for convenience.
