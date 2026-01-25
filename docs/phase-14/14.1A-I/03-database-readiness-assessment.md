# 14.1A-I – Database Readiness Assessment

## Document control

| Field | Value |
|---|---|
| Version | 0.1 |
| Date | YYYY-MM-DD |
| Environment | Production-equivalent (name/ID) |
| Database engine/version |  |
| Topology | single / primary-replica / multi-region |
| Owner |  |
| Reviewers |  |

## Executive summary

| Area | Status (Pass/Fail/At Risk) | Notes / Blockers |
|---|---:|---|
| Performance benchmarks |  |  |
| Replication |  |  |
| Failover |  |  |
| Backups & restore |  |  |
| Data integrity |  |  |
| Scaling & pooling |  |  |
| Transactions / ACID |  |  |
| Indexes / query optimization |  |  |

## 1) Performance benchmarks

Define targets (p95/p99 latency, QPS, TPS, CPU, IO):

| Metric | Target | Observed | Pass/Fail | Evidence |
|---|---:|---:|---:|---|
| P95 read query latency |  |  |  |  |
| P95 write query latency |  |  |  |  |
| Throughput (TPS/QPS) |  |  |  |  |

Benchmarks executed (tools: pgbench/sysbench/k6/etc.):

- Tool: ___
- Dataset size: ___
- Concurrency: ___
- Duration: ___

## 2) Replication status

Checklist:

- [ ] Replication enabled and healthy
- [ ] Replication lag monitored and alerting configured
- [ ] Read replicas used appropriately (if applicable)
- [ ] No replication errors in logs

Results:

| Replica | Region/AZ | Lag (avg/p95) | Status | Evidence |
|---|---|---:|---|---|
|  |  |  |  |  |

## 3) Failover mechanisms

Checklist:

- [ ] Automated failover configured (managed service) OR
- [ ] Manual runbook documented and tested
- [ ] Application connection strings support failover (multiple hosts, etc.)
- [ ] DNS/endpoint cutover validated (if used)

Failover test results:

| Test | Expected | Observed | Pass/Fail | Evidence |
|---|---|---|---:|---|
| Primary termination | Replica promoted; app recovers |  |  |  |

## 4) Backups and recovery

Checklist:

- [ ] Automated backups enabled
- [ ] Backup retention meets policy
- [ ] Point-in-time recovery (PITR) enabled (if required)
- [ ] Backups encrypted and access-controlled
- [ ] Restore tested from backup

Recovery test results:

| Test | Expected | Observed | Pass/Fail | Evidence |
|---|---|---|---:|---|
| Restore to new instance | Data intact; app can connect |  |  |  |
| PITR to timestamp | Expected state recovered |  |  |  |

## 5) Data integrity & consistency

Checklist:

- [ ] Foreign keys / constraints enabled where applicable
- [ ] Migrations are repeatable and versioned
- [ ] Data consistency checks executed (counts, checksums, invariants)
- [ ] No orphaned records detected (where applicable)

Integrity checks performed:

- ___

## 6) Scaling and connection pooling

Checklist:

- [ ] Max connections aligned with app concurrency
- [ ] Connection pooling configured (PgBouncer, RDS Proxy, etc.)
- [ ] Pool sizing and timeouts validated under load
- [ ] Read scaling strategy documented

Results:

| Item | Target | Observed | Pass/Fail | Evidence |
|---|---:|---:|---:|---|
| Max active connections |  |  |  |  |
| Pool wait time p95 |  |  |  |  |

## 7) Transaction handling / ACID

Checklist:

- [ ] Isolation levels validated for key workflows
- [ ] Idempotency strategy documented for retries
- [ ] Deadlock handling/retry logic validated
- [ ] Long-running transactions identified and mitigated

## 8) Query optimization and index performance

Checklist:

- [ ] Slow query log enabled and reviewed
- [ ] Hot paths have appropriate indexes
- [ ] Index bloat/fragmentation monitored
- [ ] Queries use prepared statements (where applicable)

Top slow queries (p95/p99):

| Query / fingerprint | P95 | P99 | Notes | Evidence |
|---|---:|---:|---|---|
|  |  |  |  |  |

## Open issues / risks

| ID | Severity | Description | Owner | ETA |
|---|---:|---|---|---|
|  |  |  |  |  |
