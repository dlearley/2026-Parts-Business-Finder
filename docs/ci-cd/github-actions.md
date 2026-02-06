# GitHub Actions Guide

This document provides an overview of the CI/CD pipeline implemented using GitHub Actions.

## Workflows

### Main CI Workflow (`ci.yml`)
Runs on every push to `main` and `develop` branches, and on all pull requests.
- **Jobs**: Lint, TypeScript type check, Formatting, Conventional commits.
- **Goal**: Fast feedback on code quality.

### Unit Test Workflow (`test.yml`)
Runs Vitest/Jest test suites across multiple Node.js versions.
- **Jobs**: Test.
- **Coverage**: Reports to Codecov with an 80% threshold.

### Integration Test Workflow (`integration-test.yml`)
Runs API tests against real service containers (PostgreSQL, Redis).
- **Jobs**: Integration test.

### Security Scanning Workflow (`security.yml`)
Performs SAST, dependency scanning, and SBOM generation.
- **Tools**: Snyk, npm audit, Syft.

### Container Security (`container-scan.yml`)
Scans built Docker images for vulnerabilities using Trivy.

### Build Images (`build-images.yml`)
Builds and pushes multi-platform Docker images to GitHub Container Registry.

### Release (`release.yml`)
Automates semantic versioning and changelog generation.

### Deployments
- **Dev**: Auto-deploy on push to `develop`.
- **Staging**: Manual trigger with approval.
- **Production**: Triggered by GitHub Release, uses Blue-Green strategy.

## Secrets Management
The following secrets must be configured in GitHub:
- `SNYK_TOKEN`: For security scanning.
- `SLACK_WEBHOOK_URL`: For notifications.
- `DOCKER_HUB_TOKEN`: (If using Docker Hub).
- `KUBECONFIG`: For Kubernetes deployments.
