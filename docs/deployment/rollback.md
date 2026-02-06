# Rollback Procedures

If a deployment causes issues, a rollback can be performed manually or via GitHub Actions.

## GitHub Actions Rollback
1. Go to the **Actions** tab.
2. Select the **Rollback** workflow.
3. Click **Run workflow**.
4. Specify the `version` and `environment`.
5. The workflow will redeploy the specified version and verify health.

## Manual Rollback
Use the `scripts/rollback.sh` script if you have access to the cluster:
```bash
./scripts/rollback.sh --version v1.2.3 --env production
```

## Post-Rollback
Investigate the root cause of the failure and ensure the fix is included in the next release.
