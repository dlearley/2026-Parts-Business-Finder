# Database Architecture Documentation
## PostgreSQL 15 High Availability & Backup Architecture

### Overview
This document describes the comprehensive database architecture designed for 99.99% uptime, automated failover, point-in-time recovery, and global disaster recovery capabilities.

### Architecture Components

```
┌─────────────────────────────────────────────────────────────────┐
│                       Application Layer                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │  App-1      │  │  App-2      │  │  App-3      │            │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘            │
└─────────┼────────────────┼──────────────────┼───────────────────┘
          │                │                  │
┌─────────▼────────────────▼──────────────────▼───────────────────┐
│                     Connection Pooling Layer                     │
│                     (pgBouncer/U Connection Pool)                  │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │ Write: Primary                                              │ │
│  │ Read: Load Balancer -> Replicas                             │ │
│  └──────────────────────────────────────────────────────────────┘ │
└─────────┬──────────────────────────────────────────────────────────┘
          │
┌─────────▼──────────────────────────────────────────────────────────┐
│                      High Availability Layer                        │
├─────────────────────────────────────────────────────────────────────┤
│  Primary DB (US-East-1)                                             │
│  ├─ Streaming Replication (sync)                                   │
│  ├─ Replica 1 (US-East-1b) - Synchronous                          │
│  ├─ Replica 2 (US-East-1c) - Asynchronous                         │
│  └─ Replica 3 (US-West-1) - Cross-region DR                     │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                     Backup & Recovery Layer                          │
├─────────────────────────────────────────────────────────────────────┤
│  pgBackRest + WAL-G + S3 Storage                                   │
│  ├─ Full Backups (Weekly, 30-day retention)                       │
│  ├─ Incremental (Daily, 7-day retention)                          │
│  ├─ WAL Archives (Hourly, 30-day retention)                     │
│  └─ Cross-region replication (DR)                                 │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                    Monitoring & Alerting Layer                       │
├─────────────────────────────────────────────────────────────────────┤
│  Prometheus + Grafana + AlertManager                               │
│  ├─ Replication lag < 1 second target                               │
│  ├─ Backup success rate 99.9%                                    │
│  ├─ Connection pool monitoring                                     │
│  └─ PITR capability validation                                   │
└─────────────────────────────────────────────────────────────────────┘
```

### Technology Stack

| Component | Technology | Purpose | Configuration |
|-----------|------------|---------|---------------|
| Database | PostgreSQL 15 | Primary data store | Streaming replication, sync replicas |
| HA Manager | Patroni | Automatic failover | 3-node cluster, 30s detection |
| Connection Pool | pgBouncer | Connection management | Transaction pooling, read/write split |
| Backup | pgBackRest | Backup automation | S3 storage, WAL archiving, PITR |
| Monitoring | Prometheus + Grafana | Metrics collection | 15s interval, HA dashboards |
| Alerting | AlertManager | Alert routing | Critical: Page, Warning: Email |
| Storage | AWS S3 + EBS | Backup & data persistence | Encrypted, cross-region replicated |
| DR Region | Cross-region replica | Disaster recovery | Async replication, RTO < 5min |

### High Availability Design

#### Primary/Replica Topology
- **Primary**: Single writeable instance in primary region
- **Synchronous Replica**: Zero data loss capability
- **Asynchronous Replicas**: Read scaling and backup source
- **Cross-region Replica**: Disaster recovery target

#### Automatic Failover (Patroni)
1. **Detection**: 3 failed health checks (30 seconds)
2. **Consensus**: Leader election via DCS (etcd/consul)
3. **Promotion**: Synchronous replica promoted
4. **Redirect**: DNS/connection pool updated
5. **Recovery**: Failed primary rejoins as replica

**Failover Metrics:**
- Detection time: < 30 seconds
- Failover time: < 1 minute
- RPO: < 30 seconds (transactions)
- RTO: < 1 minute (service available)
- Data loss: Zero (with sync replica)

#### Synchronous vs Asynchronous Replication

| Type | Durability | Performance | Use Case |
|------|-----------|-------------|----------|
| Synchronous | Zero data loss | Higher latency | Critical writes |
| Asynchronous | Possible data loss | Better performance | Read replicas, DR |

#### Connection Pooling Strategy

**pgBouncer Configuration:**
```ini
pool_mode = transaction      # Pool per transaction
max_client_conn = 10000      # Support many app connections
default_pool_size = 25       # Actual DB connections
reserve_pool_size = 5        # Buffer for spikes
```

**Read/Write Splitting:**
- Write transactions → Primary only
- Read queries → Load balanced across replicas
- Analytics queries → Dedicated replica pool
- Session consistency → Sticky to primary for user session

### Backup Architecture

#### Backup Strategy Overview

```
┌──────────────────────────────────────────────────────┐
│         Backup Timeline (30-day retention)          │
├──────────────────────────────────────────────────────┤
│ FULL 1   FULL 2   FULL 3   FULL 4                    │
│  │       │       │       │                         │
│  ├─ Inc1 ├─ Inc1 ├─ Inc1 ├─ Inc1                    │
│  ├─ Inc2 ├─ Inc2 ├─ Inc2 ├─ Inc2                    │
│  ├─ WAL  ├─ WAL  ├─ WAL  ├─ WAL                      │
│  │       │       │       │                           │
│  WAL WAL WAL WAL WAL WAL WAL WAL WAL WAL WAL ...    │
└──────────────────────────────────────────────────────┘
```

**Backup Schedule:**
- **Full Backup**: Weekly (Sunday 3 AM UTC)
- **Incremental**: Daily (3 AM UTC)
- **WAL Archive**: Continuous (every transaction)
- **Verification**: Daily (after backups)

#### pgBackRest Configuration

**Repository Structure:**
```
s3://db-backups-prod/
├── main-db/
│   ├── backup/
│   │   ├── full/
│   │   ├── diff/
│   │   └── incr/
│   ├── archive/
│   │   └── pg_wal/
│   └── backup.info
├── catalog/
│   └── backup-history.json
└── pitr-exports/
    └── recovery-dumps/
```

**Retention Policy:**
- Full backups: Last 4 weeks
- Incremental: Last 7 days
- WAL archives: Last 30 days
- PITR capability: 30 days
- Glacier transition: After 30 days
- Total retention: 1 year

#### Point-in-Time Recovery

**Recovery Process:**
1. Identify target timestamp
2. Find base backup (before target time)
3. Restore base backup to staging
4. Apply WAL files up to target time
5. Promote to primary
6. Verify data consistency

**Recovery Time:**
- Base restore: 20-40 minutes (100GB database)
- WAL apply: 1-5 minutes per hour of logs
- Total: 30-60 minutes for 24-hour recovery

### Disaster Recovery

#### Multi-Region Strategy

**Primary Region (US-East-1):**
- Active primary database
- Synchronous replica
- Asynchronous replicas
- Backup repository

**DR Region (US-West-2):**
- Async replica (lag < 5 minutes)
- Independent backup repository
- Pre-warmed standby instances
- Load balancer ready

**Failover Triggers:**
- Regional outage (AWS status)
- Primary database corruption
- Data center failure
- Network partition lasting > 5 minutes

**DR Metrics:**
- RPO: < 5 minutes (async lag)
- RTO: < 5 minutes (automated)
- Data verification: Automated consistency check
- Failback: Automated after primary recovery

#### Disaster Recovery Procedures

**Regional Failover:**
1. Monitor detects regional failure
2. Automated decision (or manual trigger)
3. Promote DR replica to primary
4. Update DNS/global load balancer
5. Redirect application traffic
6. Re-establish replication (reverse direction)
7. Verify data consistency

**Failback to Primary:**
1. Primary region restored
2. Create new replica in primary
3. Allow replication to catch up
4. Scheduled maintenance window
5. Promote primary region replica
6. Update DNS/connections
7. DR region becomes replica again

### Monitoring & Alerting

#### Key Metrics

**Replication Health:**
- `pg_replication_lag_seconds` < 1 second
- `pg_stat_replication_sync_state` = 'sync'
- `pg_wal_lsn_diff` < 100MB

**Performance Metrics:**
- Query duration p99 < 100ms
- Connection pool usage < 80%
- Cache hit ratio > 95%
- Table bloat ratio < 2.0

**Backup Health:**
- Last successful backup < 24 hours
- Backup duration < 4 hours
- Backup size growth < 10% week-over-week
- WAL archive success rate = 100%

#### Alerting Rules

**Critical (Page immediately):**
- Primary database down
- Replication lag > 10 seconds
- Backup failure (24 hours)
- Connection pool exhaustion

**High (Email + Slack):**
- Replica down
- Replication lag > 1 second
- Disk space > 85%
- Memory usage > 90%

**Warning (Slack):**
- Query duration > 1 second
- Table bloat > 50%
- Cache hit ratio < 90%
- Maintenance overdue

### Capacity Planning

#### Growth Projections

**Current Capacity:**
- Database size: 50GB
- Daily growth: 2GB/day
- Connections: 200 peak
- QPS: 1000 average, 5000 peak

**1-Year Projection:**
- Database size: ~800GB (+60% growth)
- Required storage: 1TB with overhead
- Connection requirement: 400 peak
- QPS requirement: 8000 peak

**3-Year Projection:**
- Database size: ~2TB with archival
- Sharding consideration threshold: 1TB
- Read replica scaling: Up to 5 replicas
- Connection pooling: ~1000 concurrent

#### Scaling Triggers

**Vertical Scaling:**
- CPU > 70% for 1 hour → Increase instance size
- Memory > 85% → Increase memory allocation
- Storage > 80% → Expand volume or archive

**Horizontal Scaling:**
- Read queries > 5000 QPS → Add replica
- Connection pool > 80% → Expand pool
- Geographic latency > 100ms → Regional replica

**Sharding Criteria:**
- Single table > 100M rows
- Query latency > 500ms (p99)
- Maintenance window > 4 hours
- Database size > 1TB

### Security & Compliance

#### Encryption

**At Rest:**
- Database volumes: AWS KMS encryption
- Backup files: S3 SSE-KMS encryption
- WAL archives: Same encryption key
- Cross-region: Re-encrypted with regional KMS

**In Transit:**
- SSL/TLS required for all connections
- Certificate rotation every 90 days
- TLS 1.2 minimum version
- Client certificate validation

**Key Management:**
- Database encryption key: Unique per environment
- Backup encryption key: Rotated annually
- Key access logging: CloudTrail enabled
- Key lifecycle: Automated rotation

#### Access Control

**Database Access:**
- Application user: CRUD on application schema
- Backup user: Read-only, replication permissions
- Admin user: Full access, MFA required
- Read-only user: REPLICA permissions

**Network Access:**
- Database in private subnets only
- Security group: Application tier only
- VPN required for direct access
- Bastion host for maintenance

### Runbooks

See individual runbooks in `/docs/runbooks/`:
- [Failover Procedure](runbooks/failover-procedure.md)
- [Backup Verification](runbooks/backup-verification.md)
- [PITR Recovery](runbooks/pitr-recovery.md)
- [Disaster Recovery](runbooks/disaster-recovery.md)
- [Scaling Procedures](runbooks/scaling-procedures.md)

### Success Metrics

**Availability:** 
- Target: 99.99% uptime
- Measurement: 5-minute intervals
- Exclusions: Scheduled maintenance

**Performance:**
- Query latency p99: < 100ms
- Replication lag: < 1 second
- Connection pool: < 80% utilization
- Cache hit ratio: > 95%

**Backup Success:**
- Success rate: 99.9%
- Duration: < 4 hours (full)
- Verification: 100% passing
- PITR test: Monthly successful

**Recovery Testing:**
- DR drill: Quarterly completion
- RTO achievement: < 5 minutes
- RPO achievement: < 30 seconds
- Documentation: 100% up-to-date