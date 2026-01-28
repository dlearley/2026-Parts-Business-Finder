# Enforcement Mechanisms

## 1. Technical Controls
*   **Identity & Access Management (IAM)**: Automated enforcement of RBAC and MFA through Okta and AWS IAM.
*   **Encryption Enforcement**: AWS Config rules to flag or auto-remediate unencrypted S3 buckets or RDS instances.
*   **Network Segmentation**: VPC Flow Logs and Security Group audits to ensure traffic stays within defined segments.
*   **Automated Scanning**: Dependabot and Snyk to block PRs with critical vulnerabilities.

## 2. Process Controls
*   **Change Management**: Production deployments require at least two approvals in GitHub and a passing CI build.
*   **Access Requests**: Jira-based workflow for access requests with mandatory approval steps.
*   **Incident Response**: Automated PagerDuty escalation based on CloudWatch alerts.

## 3. Compliance Monitoring
*   **Dashboard**: A real-time compliance dashboard (e.g., Vanta or Drata) to track the status of security controls.
*   **Daily Alerts**: Security team receives daily summaries of failed logins, unauthorized API calls, and new vulnerabilities.

## 4. Non-Compliance Actions
Failure to comply with security and data governance policies will result in:
1.  **Notification**: Initial alert to the individual and their manager.
2.  **Remediation**: Requirement to fix the non-compliance within a set timeframe (e.g., 24 hours).
3.  **Escalation**: Reporting to the department head and CISO if not remediated.
4.  **Disciplinary Action**: Formal warning or termination for repeated or intentional violations.
