# ADR 002: PostgreSQL as Primary Database

## Status
Accepted

## Date
2024-01-18

## Context

The 2026 Parts Business Finder platform requires a relational database to store:
- User accounts and authentication data
- Lead information and tracking
- Deal lifecycle and pricing
- Product catalog with complex relationships
- Inventory management
- Audit trails and compliance data

**Key Requirements:**
- ACID compliance for financial transactions
- Complex queries and joins across multiple entities
- Strong data consistency guarantees
- Rich data types (JSON, arrays, full-text search)
- Horizontal scalability for read-heavy workloads
- Point-in-time recovery and backup capabilities
- Geographic data support for dealer locations

We expect:
- 100,000+ users within first year
- 1M+ leads per month at scale
- Complex reporting and analytics queries
- Multi-tenant data isolation requirements

## Decision

We will use **PostgreSQL** as our primary database with the following configuration:

### Database Setup
- **Version**: PostgreSQL 15 (latest stable with JSON enhancements)
- **Hosting**: Amazon RDS for PostgreSQL
- **High Availability**: Multi-AZ deployment with automated failover
- **Read Scaling**: 2 read replicas (expandable to 5)
- **Instance Type**: db.r6g.2xlarge (8 vCPU, 64GB RAM) - vertically scalable
- **Storage**: gp3 SSD with 16,000 IOPS provisioned

### Key Features to Leverage
1. **JSONB**: Store flexible metadata while maintaining queryability
2. **Full-Text Search**: Built-in search capabilities before Elasticsearch
3. **Window Functions**: Complex analytical queries
4. **CTE (Common Table Expressions)**: Recursive queries for hierarchies
5. **Materialized Views**: Pre-computed aggregations for dashboards
6. **Partial Indexes**: Efficient indexing for filtered queries
7. **Row-Level Security**: Multi-tenant data isolation
8. **Point-in-Time Recovery**: 7-day backup retention
9. **Logical Replication**: Cross-region replication for DR

### Database Design Principles
- **Normalized core**: 3NF for transactional data (users, leads, deals)
- **Denormalized analytics**: Materialized views for reporting
- **CQRS pattern**: Separate read and write models
- **Event sourcing**: Audit table for critical entity changes
- **Partitioning**: Time-based partitioning for large tables (leads, events)

## Consequences

### Positive
- ✅ **Proven reliability**: 25+ years of production use
- ✅ **ACID compliance**: Critical for financial transactions
- ✅ **Rich feature set**: JSONB, full-text search, window functions
- ✅ **Strong consistency**: No eventual consistency issues
- ✅ **Excellent tooling**: Mature ecosystem (migrations, monitoring)
- ✅ **Performance**: Optimized for complex queries and joins
- ✅ **Scalability**: Read replicas + vertical scaling handle our load
- ✅ **GIS support**: PostGIS extension for geographic queries
- ✅ **Security**: Row-level security, encryption at rest/transit

### Negative
- ❌ **Vertical scaling limits**: Eventually need sharding for writes
- ❌ **Complexity**: More complex than document databases for simple use cases
- ❌ **Schema migrations**: Require careful planning for large tables
- ❌ **Connection overhead**: Connection pooling needed for high concurrency
- ❌ **Learning curve**: Advanced features require PostgreSQL expertise

### Neutral
- 🟡 **Operational overhead**: Managed RDS reduces but doesn't eliminate
- 🟡 **Cost**: RDS pricing vs. self-hosted
- 🟡 **Cloud lock-in**: But PostgreSQL is portable across clouds

## Alternatives Considered

### 1. MySQL
**Description**: Popular open-source relational database

**Pros:**
- Wide adoption and familiarity
- Good performance for simple queries
- Strong replication capabilities
- Mature ecosystem

**Cons:**
- Limited JSON capabilities (pre-5.7)
- No native full-text search in all versions
- Fewer advanced features (CTEs, window functions in older versions)
- Oracle ownership concerns

**Decision**: Rejected. PostgreSQL's JSONB and advanced features better fit our needs.

### 2. MongoDB (Document Database)
**Description**: NoSQL document database with flexible schemas

**Pros:**
- Flexible schema - easy to evolve
- Horizontal scalability (sharding)
- Good for unstructured data
- Natural JSON document storage

**Cons:**
- No ACID transactions across multiple documents (in earlier versions)
- Eventual consistency in sharded setups
- Limited join capabilities
- Memory-intensive for large datasets
- Reporting and analytics more difficult

**Decision**: Rejected. ACID compliance and complex reporting requirements favor PostgreSQL.

### 3. Amazon Aurora PostgreSQL
**Description**: AWS-enhanced PostgreSQL-compatible database

**Pros:**
- 5x performance improvement over PostgreSQL
- Automated storage scaling
- Up to 15 read replicas
- Continuous backup to S3
- Fast failover (under 30 seconds)

**Cons:**
- Higher cost (20-25% more than RDS PostgreSQL)
- AWS vendor lock-in
- Some PostgreSQL extensions not supported
- Less control over underlying infrastructure

**Decision**: Rejected for now. Standard RDS PostgreSQL meets our current needs at lower cost. Can migrate to Aurora later if performance requires it.

### 4. TimescaleDB (PostgreSQL Extension)
**Description**: PostgreSQL extension optimized for time-series data

**Pros:**
- Automatic time-based partitioning
- Faster time-series queries
- Continuous aggregates
- Data retention policies
- Still PostgreSQL compatible

**Cons:**
- Additional complexity
- Limited to time-based partitioning primarily
- May not need time-series optimization for all tables
- Extra extension to manage

**Decision**: Rejected for initial implementation. Will use native PostgreSQL partitioning and can add TimescaleDB later for specific time-series use cases (analytics, metrics).

### 5. CockroachDB (Distributed SQL)
**Description**: PostgreSQL-compatible, horizontally scalable SQL database

**Pros:**
- Horizontal scalability (no sharding needed)
- Strong consistency
- PostgreSQL wire protocol compatible
- Cloud-native architecture

**Cons:**
- Younger technology (less mature)
- Some PostgreSQL features not supported
- Higher write latency due to consensus
- Limited ecosystem and tooling
- More expensive than RDS

**Decision**: Rejected. Maturity and ecosystem of PostgreSQL outweigh horizontal scaling benefits at our current scale.

## Implementation Strategy

### Phase 1: Development Setup (Week 1-2)
- [ ] Provision RDS PostgreSQL instance (dev/staging)
- [ ] Set up database migration system (Node.js: node-pg-migrate)
- [ ] Configure connection pooling (PgBouncer)
- [ ] Create base schema and initial migrations
- [ ] Set up local development databases (Docker)

### Phase 2: Core Schema (Week 3-6)
- [ ] Design and implement user management schema
- [ ] Create leads and deals table structure
- [ ] Implement product catalog schema
- [ ] Add indexes and constraints
- [ ] Set up read replicas

### Phase 3: Advanced Features (Week 7-10)
- [ ] Implement materialized views for dashboards
- [ ] Set up row-level security for multi-tenancy
- [ ] Configure logical replication for analytics
- [ ] Implement partitioning strategy for large tables
- [ ] Set up automated backup and PITR

### Phase 4: Optimization and Hardening (Week 11-12)
- [ ] Performance testing and query optimization
- [ ] Set up monitoring and alerting (pg_stat_statements)
- [ ] Configure slow query logging
- [ ] Implement connection pooling optimization
- [ ] Set up automated vacuum and analyze

## Performance Projections

### Database Sizing
Based on anticipated growth:

**Year 1 Projections:**
- Users: 100,000 (50MB)
- Leads: 12M records (8GB with indexes)
- Deals: 1M records (2GB with indexes)
- Products: 100,000 records (1GB)
- Events/Audit: 50M records (25GB)
- **Total**: ~36GB (with 3x growth factor = 108GB)

**Year 2 Projections:**
- 3x data growth = ~325GB
- Plan for sharding or Aurora migration

### Query Performance Targets
- **Simple lookups** (by ID): < 10ms
- **Indexed queries**: < 50ms
- **Complex joins**: < 200ms
- **Analytics queries**: < 1000ms
- **Full-text search**: < 100ms (before Elasticsearch optimization)

## References

- [PostgreSQL Official Documentation](https://www.postgresql.org/docs/)
- [PostgreSQL 15 Release Notes](https://www.postgresql.org/docs/15/release-15.html)
- [AWS RDS PostgreSQL Best Practices](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_BestPractices.html)
- [PostgreSQL Performance Tuning](https://www.postgresql.org/docs/current/performance-tips.html)
- [Database Design for Mere Mortals](https://www.amazon.com/Database-Design-Mere-Mortals-Relational/dp/0321884493)

## Decision Makers
- CTO: Jane Smith
- VP Engineering: John Doe
- Lead DBA: Sarah Wilson
- Principal Architect: Bob Johnson

## Sign-off
- ✅ Jane Smith, CTO
- ✅ John Doe, VP Engineering
- ✅ Sarah Wilson, Lead DBA
- ✅ Bob Johnson, Principal Architect

## Future Considerations

### Potential Future Changes
1. **Aurora Migration**: If we exceed RDS performance or need more read replicas
2. **TimescaleDB**: For specific time-series use cases (analytics, metrics)
3. **Read Replica Scaling**: Add more read replicas (up to 5) as read load increases
4. **Sharding**: If write load exceeds single instance capacity (2+ years)
5. **Aurora Global**: For multi-region active-active setup

### Migration Path
- Aurora PostgreSQL is wire-protocol compatible
- Can migrate with minimal code changes
- AWS DMS can assist with zero-downtime migration
- Plan for 6-12 month timeline if needed