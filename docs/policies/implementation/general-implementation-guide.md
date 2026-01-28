# General Implementation Guide for Core Policies

This guide provides implementation details for the core policies not covered by specific guides.

## 1. Privacy Policy (Customer-Facing)
*   **System Implementation**: Integrate a Cookie Consent Banner (e.g., OneTrust or Cookiebot) on the website.
*   **Process**: Set up a dedicated email address (`privacy@...`) and a Jira queue for handling Data Subject Access Requests (DSARs).
*   **Verification**: Monthly audit of the cookie consent logs.

## 2. Data Protection Policy
*   **Technical Controls**: Implement Data Loss Prevention (DLP) rules in Google Workspace and Slack to prevent sharing of PII.
*   **Training**: Include "Secure Data Handling" in the annual security training.

## 3. Access Control Policy
*   **System**: Configure RBAC in the AWS console and the production database.
*   **Audit**: Automate a quarterly report of all active users and their permissions for manager review.

## 4. Authentication & Authorization Policy
*   **Password Policy**: Enforce via Okta/Active Directory settings.
*   **Session Management**: Set session timeouts in the application code and SSO provider.

## 5. Data Breach Notification Policy
*   **Readiness**: Maintain a "Breach Response Kit" containing contact info for regulators, legal counsel, and PR firms.
*   **Templates**: Pre-approve notification templates for different regions (EU, US).

## 6. Backup & Recovery Policy
*   **Automation**: Use AWS Backup to centralize and automate backup schedules for RDS, EBS, and S3.
*   **Testing**: Schedule a "Restoration Day" once per quarter to test data recovery.

## 7. Change Management Policy
*   **CI/CD**: Configure GitHub Actions to require 2 approvals and successful status checks for all merges to `main`.
*   **Rollback**: Standardize the use of Helm charts or similar for easy application rollbacks.

## 8. Compliance & Audit Policy
*   **Evidence Collection**: Use an automated compliance tool (e.g., Vanta, Drata) to continuously collect evidence of control operations.
*   **Training**: Brief all team leads on their role during an external audit.
