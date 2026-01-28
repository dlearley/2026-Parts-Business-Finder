# Authentication & Authorization Policy

## 1. Authentication Methods
*   **Multi-Factor Authentication (MFA)**: MFA is mandatory for all employee access to corporate systems, including email, VPN, and cloud providers.
*   **Single Sign-On (SSO)**: SSO should be used where possible to centralize identity management.
*   **Password Requirements**:
    *   Minimum 12 characters.
    *   Combination of uppercase, lowercase, numbers, and symbols.
    *   Passwords must not contain common dictionary words or personal info.
    *   Password rotation is required only if a compromise is suspected.

## 2. Authorization Rules
*   Authorization is determined by the user's role and assigned permissions.
*   The system must enforce authorization checks at every entry point to sensitive data or functionality.

## 3. Session Management
*   Sessions must time out after a period of inactivity (e.g., 30 minutes for sensitive apps).
*   Session tokens must be securely generated and protected against hijacking.
*   Concurrent sessions for a single user should be limited.

## 4. Access Certification
*   Managers must certify the access levels of their team members annually.
*   System administrators must certify the configuration of authorization rules annually.

---
**Version**: 1.0  
**Effective Date**: 2024-01-28  
**Last Reviewed**: 2024-01-28
