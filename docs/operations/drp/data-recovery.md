---
title: Data Recovery Procedures
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Data Recovery Procedures

## Point-in-Time Recovery (PITR) Processes
1. Identify the exact timestamp of the data loss/corruption.
2. Log into the Cloud Console (AWS RDS / GCP Cloud SQL).
3. Select "Restore to point in time".
4. Specify the timestamp and a new instance identifier.
5. Once the new instance is ready, verify data.

## Selective Data Recovery
If only a specific subset of data needs recovery (e.g., one table):
1. Restore the full database to a temporary instance.
2. Export the specific table:
   ```bash
   pg_dump -t table_name temporary_db > table_recovery.sql
   ```
3. Import the table into the production database (carefully).

## Verification Procedures
- Run count checks on the recovered table.
- Verify foreign key integrity.
- Manually inspect a sample of recovered records.

## Communication During Recovery
- Update the `#incident-war-room` channel every 15 minutes with progress.
- Post status updates for internal stakeholders: "Data restoration at 45%...".
