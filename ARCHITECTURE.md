# Analytics Dashboard Architecture

## System Overview

The Analytics Dashboard is a multi-tier application designed to provide real-time business intelligence with high performance and scalability.

## Architecture Layers

### 1. Presentation Layer (Frontend)

**Technology**: React 18 + TypeScript + Vite

**Components**:
- **Pages**: Dashboard list, viewer, analytics home
- **Widgets**: KPI cards, line charts, bar charts, pie charts, tables, heatmaps
- **Services**: API clients for dashboards, metrics, exports
- **Stores**: Zustand for state management

**Design Patterns**:
- Component composition for reusability
- Custom hooks for data fetching
- Context for global state
- Service layer for API abstraction

### 2. API Layer (Backend)

**Technology**: Express + TypeScript + Node.js

**Structure**:
```
src/
├── routes/          # HTTP endpoints
├── services/        # Business logic
├── middleware/      # Auth, error handling, logging
├── db/              # Database clients
└── config/          # Configuration management
```

**Key Services**:
- **DashboardService**: CRUD operations, access control, caching
- **MetricsService**: Query execution, aggregation, caching
- **ExportService**: PDF/CSV generation
- **AlertService**: Threshold monitoring, notifications
- **ReportService**: Scheduled report delivery

### 3. Data Layer

**PostgreSQL** - Dashboard Metadata
- Dashboard configurations
- User preferences
- Sharing permissions
- Scheduled reports
- KPI alerts
- Audit logs

**ClickHouse** - Analytics Data
- Event data (searches, views, orders)
- Aggregated metrics
- Materialized views
- Pre-calculated summaries

**Redis** - Caching
- Query result cache (5-60 min TTL)
- Session data
- Rate limiting counters

## Data Flow

### Dashboard View Request
```
1. User requests dashboard
2. Frontend fetches dashboard config from API
3. API checks cache (Redis)
4. If cache miss, query PostgreSQL
5. Frontend fetches metric data for widgets
6. API checks metric cache (Redis)
7. If cache miss, query ClickHouse
8. Results aggregated and returned
9. Frontend renders charts
```

### Metric Query Flow
```
1. Metric request arrives at API
2. Build cache key from parameters
3. Check Redis cache
4. If hit, return cached result
5. If miss, build ClickHouse query
6. Execute query with timeout
7. Transform and aggregate results
8. Cache results in Redis
9. Return to client
```

## Caching Strategy

### Three-Level Cache

**Level 1: Browser Cache**
- Static assets (1 year)
- Dashboard configs (5 min)

**Level 2: Redis Cache**
- Query results (5-60 min TTL)
- Metric aggregations (1 hour TTL)
- Dashboard lists (5 min TTL)

**Level 3: Materialized Views**
- Pre-aggregated metrics (hourly refresh)
- Trending parts, search patterns, vendor stats

### Cache Invalidation

**Time-based**:
- Automatic expiry via TTL
- Different TTLs based on data volatility

**Event-based**:
- Dashboard updates invalidate config cache
- Manual refresh button bypasses cache

**Pattern-based**:
- Flush all metrics for a user/dashboard
- Bulk invalidation on schema changes

## Query Optimization

### ClickHouse Optimizations

**Materialized Views**:
- Pre-aggregate common queries
- Reduce query time from seconds to milliseconds
- Refresh hourly via scheduled jobs

**Indexes**:
- Bloom filters on user_id
- Set indexes on categorical fields
- Granularity tuning for performance

**Partitioning**:
- By date (YYYYMMDD)
- By category for large tables
- Pruning old partitions

**Query Patterns**:
- Use `toDate()` instead of `toDateTime()` when possible
- Pre-filter with WHERE before JOIN
- Limit result sets to necessary rows
- Use approximate functions (uniq vs uniqExact) where acceptable

### PostgreSQL Optimizations

**Indexes**:
- B-tree on ID columns
- Partial indexes on filtered queries
- GIN indexes on JSONB config columns

**Connection Pooling**:
- Max 20 connections
- Idle timeout 30 seconds
- Connection recycling

## Scalability

### Horizontal Scaling

**API Servers**:
- Stateless design enables load balancing
- Multiple API instances behind ALB
- Session data in Redis (shared)

**ClickHouse Cluster**:
- Distributed tables across nodes
- Replication for availability
- Sharding by date or category

**Redis Cluster**:
- Master-replica setup
- Sentinel for failover
- Cluster mode for large datasets

### Vertical Scaling

**ClickHouse**:
- Memory: 32-64 GB recommended
- CPU: 8-16 cores for query parallelism
- Disk: SSD for fast query execution

**PostgreSQL**:
- Memory: 8-16 GB
- CPU: 4-8 cores
- Disk: SSD, replication for HA

## Security Architecture

### Authentication & Authorization

**JWT-based Authentication**:
- Tokens issued on login
- 24-hour expiry
- Refresh tokens for extended sessions

**Role-Based Access Control (RBAC)**:
- Admin: Full access
- Manager: Team dashboards
- Analyst: Read-only
- Executive: High-level dashboards only

**Permission Checks**:
- Dashboard ownership check
- Share permission validation
- API endpoint guards

### Data Security

**Encryption**:
- TLS 1.3 for data in transit
- AES-256 for data at rest
- Encrypted database connections

**Data Masking**:
- PII fields hidden by role
- Email, phone number redaction
- Configurable masking rules

**Audit Logging**:
- All dashboard access logged
- IP address, user agent captured
- 90-day retention

**Rate Limiting**:
- 100 requests/min per user
- Configurable per endpoint
- Redis-backed counters

## Monitoring & Observability

### Metrics Collection

**Application Metrics**:
- Request rate, latency, error rate
- Dashboard load times
- Query execution times
- Cache hit ratios

**Infrastructure Metrics**:
- CPU, memory, disk usage
- Database connection pools
- Redis memory usage
- ClickHouse query queue

**Business Metrics**:
- Active users
- Dashboard views
- Export counts
- Alert triggers

### Logging

**Structured Logging** (Winston):
- JSON format
- Log levels: debug, info, warn, error
- Request/response logging
- Error stack traces

**Log Aggregation**:
- Centralized log collection
- Searchable via Elasticsearch/CloudWatch
- Retention: 30 days

### Alerting

**Infrastructure Alerts**:
- API response time > 1s
- Error rate > 1%
- Database connection pool exhausted
- Cache hit rate < 50%

**Business Alerts**:
- Dashboard load time > 5s
- Query timeout rate > 5%
- Export failures > 10/hour

## Deployment Architecture

### Production Environment

```
┌─────────────────────────────────────────┐
│          Load Balancer (ALB)            │
└──────────────┬──────────────────────────┘
               │
       ┌───────┴────────┐
       │                │
┌──────▼──────┐  ┌──────▼──────┐
│  API Server │  │  API Server │  (Auto-scaling)
│  (Node.js)  │  │  (Node.js)  │
└──────┬──────┘  └──────┬──────┘
       │                │
       └───────┬────────┘
               │
    ┌──────────┴───────────┐
    │                      │
┌───▼────┐  ┌─────▼──────┐  ┌──────▼──────┐
│ Redis  │  │ PostgreSQL │  │ ClickHouse  │
│Cluster │  │  Primary   │  │   Cluster   │
└────────┘  │   Replica  │  └─────────────┘
            └────────────┘
```

### Development Environment

```
┌─────────────────────────────────────────┐
│      Vite Dev Server (Port 3000)        │
└──────────────┬──────────────────────────┘
               │
┌──────────────┴──────────────────────────┐
│   Express API Server (Port 3001)        │
└──────────────┬──────────────────────────┘
               │
    ┌──────────┴──────────┐
    │                     │
┌───▼────┐  ┌────▼─────┐  ┌──────▼──────┐
│ Redis  │  │PostgreSQL│  │ ClickHouse  │
│ Local  │  │  Local   │  │    Local    │
└────────┘  └──────────┘  └─────────────┘
```

## Technology Decisions

### Why React?
- Large ecosystem, mature tooling
- Component reusability
- Excellent TypeScript support
- Strong community for chart libraries

### Why Express?
- Simple, unopinionated
- Extensive middleware ecosystem
- Good TypeScript support
- Easy to understand and maintain

### Why ClickHouse?
- Built for analytics workloads
- Columnar storage for fast aggregations
- Excellent compression
- Sub-second query times on billions of rows

### Why Redis?
- In-memory performance
- Simple data structures
- Pub/sub for real-time updates
- Excellent client libraries

### Why PostgreSQL?
- ACID compliance for metadata
- JSONB for flexible schemas
- Mature, battle-tested
- Rich query capabilities

## Future Enhancements

### Short-term (Next 3 months)
- Drag-and-drop dashboard builder
- More chart types (Sankey, treemap, heatmap)
- Advanced filtering (multiple conditions)
- Dashboard templates marketplace

### Mid-term (3-6 months)
- Machine learning insights (anomaly detection)
- Predictive analytics
- Natural language queries
- Mobile app

### Long-term (6-12 months)
- Embedded analytics for customers
- White-label dashboards
- Real-time streaming (WebSockets)
- AI-powered recommendations

## Performance Benchmarks

### Target Performance

| Operation | Target | Current |
|-----------|--------|---------|
| Dashboard load | < 2s | TBD |
| Metric query | < 500ms | TBD |
| Chart render | < 1s | TBD |
| Export generation | < 10s | TBD |
| Cache hit rate | > 80% | TBD |

### Load Testing Results

To be determined during performance testing phase.

## Disaster Recovery

### Backup Strategy

**PostgreSQL**:
- Daily full backups
- Continuous WAL archiving
- Point-in-time recovery enabled
- 30-day retention

**ClickHouse**:
- Daily incremental backups
- S3 storage for backups
- 90-day retention
- Automated restore testing

**Redis**:
- RDB snapshots every 6 hours
- AOF for durability
- 7-day retention

### Recovery Procedures

**Database Failure**:
1. Promote replica to primary (PostgreSQL)
2. Update connection strings
3. Verify data integrity
4. Restore from backup if needed

**Complete Data Loss**:
1. Provision new infrastructure
2. Restore from latest backup
3. Replay WAL/incremental backups
4. Validate data consistency
5. Resume operations

**Estimated Recovery Time**:
- RTO (Recovery Time Objective): < 1 hour
- RPO (Recovery Point Objective): < 15 minutes

## Compliance

### Data Privacy
- GDPR-compliant data handling
- User consent management
- Right to erasure support
- Data portability features

### Audit Requirements
- All access logged
- 90-day audit trail
- Tamper-proof logs
- Exportable audit reports

## Conclusion

This architecture provides a robust, scalable foundation for the analytics dashboard. The three-tier design with caching at multiple levels ensures excellent performance while the monitoring and security layers provide operational excellence and data protection.
