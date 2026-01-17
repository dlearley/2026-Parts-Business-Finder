# State management

Remote state is configured using:
- **S3 bucket** for state storage
- **DynamoDB table** for state locking

See `backend.tf` for the backend definition.

## Keys per environment
The provided scripts use a distinct `key` per environment:
- `dev/terraform.tfstate`
- `staging/terraform.tfstate`
- `production/terraform.tfstate`

Override with:

```bash
TF_STATE_KEY=custom/key ./scripts/init.sh dev
```

## Security recommendations
- Enable S3 bucket versioning and encryption
- Block public access
- Restrict bucket access to Terraform principals
- Consider MFA delete for production
