# Encryption Implementation Guide

## 1. Key Management System (KMS) Setup
*   **AWS KMS**: Primary service for key management.
*   **Key Policy**: Restrict `kms:Decrypt` permissions to specific application roles.
*   **CloudTrail**: Enable logging for all KMS API calls.

## 2. Encryption at Rest
*   **RDS**: Enable Storage Encryption at instance creation.
*   **S3**: Use Server-Side Encryption with KMS keys (SSE-KMS).
*   **EBS**: All volumes must be encrypted using the default account key or a custom KMS key.

## 3. Encryption in Transit
*   **ALB/CloudFront**: Use AWS Certificate Manager (ACM) to provision TLS certificates.
*   **Protocol**: Force HTTPS by redirecting HTTP traffic.
*   **Cipher Suites**: Only allow "Secure" cipher suites (e.g., ECDHE-RSA-AES256-GCM-SHA384).

## 4. Key Rotation Procedures
*   Enable "Automatic Key Rotation" in AWS KMS for customer-managed keys.
*   For manual rotation, create a new key version and update the application configuration to use the new Key ID.
