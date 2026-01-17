# database module (AWS RDS)

Creates:
- RDS PostgreSQL 16 primary instance
- Optional single read replica (enabled by default in production)
- DB subnet group (private database subnets)
- Custom parameter group tuned for the application
- Encryption (KMS)
- Enhanced monitoring + Performance Insights
- CloudWatch alarms for CPU, storage, connections, and replica lag

## Secrets
The master password is generated and managed by RDS (`manage_master_user_password = true`) and stored in AWS Secrets Manager. The module outputs the secret ARN.
