# MFA Implementation Guide

## 1. Overview
Multi-Factor Authentication (MFA) is a critical security control to prevent unauthorized access. This guide details the technical and operational setup for MFA.

## 2. System Configuration
*   **Provider**: Okta (Primary Identity Provider).
*   **Enforcement**: MFA is required for all logins.
*   **Methods**:
    1.  Okta Verify (Push notification) - Preferred.
    2.  Hardware Keys (YubiKey) - Required for privileged accounts.
    3.  TOTP (Google Authenticator) - Backup.

## 3. User Enrollment
*   During onboarding, users are prompted to set up MFA upon their first login to the SSO portal.
*   A minimum of two factors should be registered to prevent lockout.

## 4. Recovery Procedures
*   If a user loses their MFA device, they must contact IT Support.
*   IT Support will verify identity through a secondary method (e.g., manager confirmation, video call).
*   Temporary bypass codes are valid for 24 hours only.

## 5. Monitoring
*   Logs of failed MFA attempts are reviewed daily.
*   Multiple failures trigger an automated alert to the Security Team.
