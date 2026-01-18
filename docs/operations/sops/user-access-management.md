---
title: User Access & IAM Management SOP
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: high
---

# User Access & IAM Management SOP

## Purpose
Procedures for granting and revoking access to production systems.

## Onboarding
1. Request manager approval for access level.
2. Add user to the relevant Google Group or LDAP group.
3. Grant IAM roles via Terraform:
   ```hcl
   module "production_access" {
     source = "./modules/iam"
     users  = ["user@example.com"]
     role   = "viewer"
   }
   ```
4. Verify user can log in with MFA enabled.

## Offboarding
1. **Immediate**: Revoke all IAM roles in the cloud console.
2. Remove user from all internal Slack channels and PagerDuty schedules.
3. Rotate shared credentials if the user had access to them.

## Quarterly Access Audit
- Every 3 months, review all users with "Write" or "Admin" access.
- Remove any inactive users or those who have changed roles.
