# Staging Environment Deployment

Staging is used for final verification before production. It requires a manual trigger.

## Process
1. Navigate to the **Actions** tab in GitHub.
2. Select the **Deploy Staging** workflow.
3. Click **Run workflow**.
4. A manual approval might be required depending on environment settings.
5. Deployment proceeds to the Staging cluster.
6. Full smoke test suite and performance tests run.
7. DAST scan is initiated.

## Verification
Review the performance metrics and security reports before proceeding to a production release.
