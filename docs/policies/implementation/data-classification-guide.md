# Data Classification Implementation Guide

## 1. Classification Schema
See [Data Governance Policy](../core/02-data-governance.md) for definitions.

## 2. Labelling Procedures
*   **Documents**: All internal documents must include the classification in the header/footer (e.g., "Classification: Confidential").
*   **Databases**: Tables and columns must be tagged in the data catalog with their classification level.
*   **Code**: Any hardcoded references or configuration files must be treated as Level 5 (Highly Restricted).

## 3. Storage and Handling
*   **Level 1-2**: Standard cloud storage (e.g., S3 with default encryption).
*   **Level 3**: S3 with KMS encryption, restricted bucket policy.
*   **Level 4-5**: Encrypted at rest (AES-256), access logging enabled, restricted to VPC.

## 4. Automation Tools
*   Use Amazon Macie or similar tools to automatically discover and classify PII in S3 buckets.
*   Implement data loss prevention (DLP) rules in email and chat tools to block unencrypted Level 4/5 data sharing.

## 5. Review and Remediation
*   Quarterly scan of all storage to ensure data is correctly classified.
*   Identify misclassified data and move it to appropriate storage with correct controls.
