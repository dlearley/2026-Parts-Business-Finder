# CI/CD Troubleshooting

## Common Issues

### Cache Invalidation
If you see unexpected behavior with dependencies, you can force a cache refresh by changing the version in `package.json` or by manually deleting the cache in GitHub Actions settings.

### Docker Build Failures
- Ensure the base image is accessible.
- Check for network timeouts during `pnpm install`.
- Verify that `Dockerfile` and `.dockerignore` are correctly configured.

### Deployment Failures
- **Authentication**: Check if `KUBECONFIG` or registry secrets have expired.
- **Resource Constraints**: Verify if the cluster has enough CPU/Memory for the new deployment.
- **Health Checks**: If the app fails health checks, it might be due to missing environment variables.

### Slack Notifications Not Sending
Verify that `SLACK_WEBHOOK_URL` is correctly set in GitHub Secrets and hasn't expired.
