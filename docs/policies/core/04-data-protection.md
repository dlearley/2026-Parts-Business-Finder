# Data Protection Policy

## 1. Purpose
This policy outlines the technical and organizational measures implemented by Parts Business Finder to protect personal and sensitive data from unauthorized access, loss, or destruction.

## 2. Data Handling Procedures
*   Data must be classified upon creation according to the Data Governance Policy.
*   Level 4 (PII) and Level 5 (Sensitive) data must be encrypted both at rest and in transit.
*   Sensitive data must not be stored on local devices or unencrypted removable media.

## 3. Encryption Requirements
*   **At Rest**: All databases and file storage containing sensitive data must use AES-256 encryption.
*   **In Transit**: All data transmission over public networks must use TLS 1.2 or higher.

## 4. Access Controls
*   Access to data is granted based on the "Need to Know" and "Least Privilege" principles.
*   Multi-factor authentication (MFA) is required for accessing production environments and sensitive data.

## 5. Third-Party Requirements
*   All vendors and subprocessors must sign a Data Processing Agreement (DPA).
*   Vendor security posture must be assessed prior to engagement and periodically thereafter.

## 6. Incident Response and Data Breach
*   Any suspected data breach must be reported immediately to the Security Officer.
*   The Incident Response Policy and Data Breach Notification Policy must be followed in the event of a breach.

---
**Version**: 1.0  
**Effective Date**: 2024-01-28  
**Last Reviewed**: 2024-01-28
