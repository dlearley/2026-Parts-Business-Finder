# Production Deployment

Production deployments are triggered by creating a new GitHub Release.

## Blue-Green Strategy
We use a blue-green deployment strategy to minimize downtime and risk.
1. **Blue**: Current live version.
2. **Green**: New version being deployed.

The workflow:
1. Deploys the new version (Green) alongside the current one (Blue).
2. Performs health checks on the Green environment.
3. Shifts traffic from Blue to Green.
4. If health checks fail or anomalies are detected, traffic is shifted back to Blue.

## Rollback
In case of issues post-deployment, use the **Rollback** workflow or the manual rollback script.
