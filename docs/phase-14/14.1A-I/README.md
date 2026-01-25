# Phase 14.1A-I Deliverables

Complete the following documents during the Phase 14.1A-I validation gate:

1. [Infrastructure Validation Report](./01-infrastructure-validation-report.md)
2. [API Endpoint Verification Checklist](./02-api-endpoint-verification-checklist.md)
3. [Database Readiness Assessment](./03-database-readiness-assessment.md)
4. [Monitoring & Alerting Verification](./04-monitoring-alerting-verification.md)
5. [Performance Test Report](./05-performance-test-report.md)
6. [Disaster Recovery Validation Report](./06-disaster-recovery-validation-report.md)
7. [Sign-off Document](./07-sign-off.md)

## Evidence

Store raw artifacts under `evidence/phase-14/14.1A-I/` and reference them in each document:

- load test outputs (CSV/JSON), graphs
- monitoring screenshots / exported dashboards
- incident timeline notes
- backup/restore command outputs
- replication/failover test logs

Recommended structure:

```
evidence/phase-14/14.1A-I/
  infra/
  api/
  database/
  monitoring/
  performance/
  dr/
```

## Optional helper scripts

See `scripts/validation/` for basic HTTP endpoint checks. These scripts are intentionally minimal and should be adapted to the final stack (auth headers, gateway domains, etc.).
