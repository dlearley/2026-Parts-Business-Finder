---
title: Database Troubleshooting Guide
status: active
version: 1.0.0
last_updated: 2024-05-20
---

# Database Troubleshooting Guide

## Query Performance Analysis
- Use `pg_stat_statements` to find the most time-consuming queries.
- Check for high "Total Time" and "Mean Time".

## Lock Detection & Resolution
To find blocked queries:
```sql
SELECT blocked_locks.pid     AS blocked_pid,
       blocking_locks.pid    AS blocking_pid,
       blocked_activity.query AS blocked_statement,
       blocking_activity.query AS current_statement_in_blocking_process
 FROM  pg_catalog.pg_locks         blocked_locks
  JOIN pg_catalog.pg_stat_activity blocked_activity  ON blocked_locks.pid = blocked_activity.pid
  JOIN pg_catalog.pg_locks         blocking_locks    ON blocking_locks.locktype = blocked_locks.locktype
  AND blocking_locks.DATABASE IS NOT DISTINCT FROM blocked_locks.DATABASE
  AND blocking_locks.relation IS NOT DISTINCT FROM blocked_locks.relation
  AND blocking_locks.page IS NOT DISTINCT FROM blocked_locks.page
  AND blocking_locks.tuple IS NOT DISTINCT FROM blocked_locks.tuple
  AND blocking_locks.virtualxid IS NOT DISTINCT FROM blocked_locks.virtualxid
  AND blocking_locks.transactionid IS NOT DISTINCT FROM blocked_locks.transactionid
  AND blocking_locks.classid IS NOT DISTINCT FROM blocked_locks.classid
  AND blocking_locks.objid IS NOT DISTINCT FROM blocked_locks.objid
  AND blocking_locks.objsubid IS NOT DISTINCT FROM blocked_locks.objsubid
  AND blocking_locks.pid != blocked_locks.pid
  JOIN pg_catalog.pg_stat_activity blocking_activity ON blocking_locks.pid = blocking_activity.pid
 WHERE NOT blocked_locks.GRANTED;
```

## Connection Pool Status
- Check if pool size is sufficient for the number of application pods.
- Monitor `waiting` connections in `pg_stat_activity`.

## Replication Lag Investigation
- Command (Postgres): `SELECT now() - pg_last_xact_replay_timestamp() AS replication_lag;`.
- Check network throughput between primary and replica.

## Backup Verification Procedures
- See [Database Management SOP](../sops/database-management.md).
