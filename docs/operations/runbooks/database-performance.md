---
title: Database Performance Degradation Runbook
status: active
version: 1.0.0
last_updated: 2024-05-20
severity: high
---

# Database Performance Degradation Runbook

## Detection Metrics & Thresholds
- **CPU Utilization**: > 80% for 5 minutes.
- **Read/Write Latency**: > 200ms.
- **Waiting Connections**: > 10.
- **Replication Lag**: > 60 seconds.

## Query Analysis Procedures
1. **Identify Slow Queries**:
   ```sql
   SELECT pid, now() - query_start AS duration, query, state
   FROM pg_stat_activity
   WHERE state != 'idle' AND (now() - query_start) > interval '5 seconds'
   ORDER BY duration DESC;
   ```
2. **Explain Plan**: Run `EXPLAIN ANALYZE <query>` for identified slow queries.

## Index Optimization Steps
- Check for missing indexes on frequently filtered columns.
- Identify unused indexes:
  ```sql
  SELECT relname, indexrelname, idx_scan
  FROM pg_stat_user_indexes
  WHERE idx_scan = 0;
  ```

## Connection Pool Investigation
- Check current connections count vs max:
  ```sql
  SELECT count(*), state FROM pg_stat_activity GROUP BY state;
  ```
- If connections are exhausted, identify which service is holding them.

## Emergency Mitigation Strategies
1. **Kill Long-running Query**:
   ```sql
   SELECT pg_terminate_backend(pid);
   ```
2. **Scale Up Instance**: Upgrade to a larger DB instance type (requires short downtime).
3. **Enable Read Replica**: Redirect read-heavy traffic to the follower.

## Post-incident Review
- Document findings in RCA.
- Implement permanent index or query fixes.
