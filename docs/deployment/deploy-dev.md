# Development Environment Deployment

The development environment is automatically updated whenever code is pushed to the `develop` branch.

## Process
1. Push to `develop`.
2. `CI` and `Unit Test` workflows run.
3. `Deploy Dev` workflow triggers.
4. Application is deployed to the Dev Kubernetes cluster.
5. Smoke tests are executed.
6. Slack notification is sent.

## Access
- **API URL**: `https://api.dev.example.com`
- **Dashboard**: `https://dev.example.com`
