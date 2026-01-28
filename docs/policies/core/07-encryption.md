# Encryption Policy

## 1. Standards
Parts Business Finder mandates the use of industry-standard encryption algorithms:
*   **Symmetric**: AES-256.
*   **Asymmetric**: RSA (2048-bit or higher) or ECC.
*   **Hashing**: SHA-256 or higher.

## 2. Data Encryption at Rest
*   All production databases must use Transparent Data Encryption (TDE) or disk-level encryption.
*   Backups must be encrypted using the same standards as the primary data.
*   Sensitive fields (e.g., passwords) must be hashed with a unique salt (e.g., using Argon2 or bcrypt).

## 3. Data Encryption in Transit
*   All web traffic must use HTTPS (TLS 1.2+).
*   Non-HTTPS protocols (e.g., FTP, Telnet) are prohibited for sensitive data.
*   VPNs must be used for remote administrative access to internal networks.

## 4. Key Management Procedures
*   Encryption keys must be stored separately from the encrypted data.
*   Use a dedicated Key Management Service (KMS) for generating, storing, and rotating keys.
*   Access to keys must be restricted to the minimum necessary personnel and services.

## 5. Key Rotation
*   Master keys must be rotated at least annually.
*   Data encryption keys should be rotated if a compromise is suspected or as per best practices for the specific service.

---
**Version**: 1.0  
**Effective Date**: 2024-01-28  
**Last Reviewed**: 2024-01-28
