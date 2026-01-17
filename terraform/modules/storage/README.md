# storage module (AWS S3)

Creates:
- Application bucket with versioning, encryption, public-access-block, lifecycle policies
- Separate access logging bucket
- Bucket policy to:
  - deny insecure transport (non-HTTPS)
  - deny unencrypted uploads
  - optionally allow read/write for IRSA role ARNs

Use `allowed_role_arns` to grant application service accounts access via IRSA.
