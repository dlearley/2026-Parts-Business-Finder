# Architecture Documentation

## System Overview

The Analytics & Business Metrics System is a microservice designed to capture, process, and analyze business metrics for the Parts Finder platform. It provides real-time dashboards, advanced analytics features, and CRM integrations.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐       │
│  │   Web App   │  │  Mobile App │  │   Third Party│       │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘       │
└─────────┼────────────────┼─────────────────┼─────────────────┘
          │                │                 │
          └────────────────┼─────────────────┘
                           │ HTTPS/WSS
          ┌────────────────▼─────────────────┐
          │      Load Balancer (Nginx)      │
          │      SSL Termination             │
          │      Rate Limiting               │
          └────────────────┬─────────────────┘
                           │
          ┌────────────────▼─────────────────┐
          │      API Gateway / Express       │
          │  ┌─────────────────────────┐    │
          │  │   Auth Middleware      │    │
          │  │   Rate Limiting        │    │
          │  │   Request Validation   │    │
          │  └─────────────────────────┘    │
          └──────┬────────────┬────────────┘
                 │            │
    ┌────────────▼────┐  ┌──▼────────────┐
    │  Event Tracking │  │   Analytics   │
    │   Service      │  │    Service    │
    └───────┬────────┘  └──┬───────────┘
            │               │
    ┌───────▼─────────────▼───────────┐
    │         Business Logic Layer        │
    │  ┌──────────────────────────────┐ │
    │  │  Event Tracking Service     │ │
    │  │  Metrics Service            │ │
    │  │  Dashboard Service          │ │
    │  │  Funnel Service             │ │
    │  │  Cohort Service            │ │
    │  │  Alert Service             │ │
    │  │  Report Service            │ │
    │  │  CRM Integration Service    │ │
    │  └──────────────────────────────┘ │
    └──────┬─────────────┬────────────┘
           │             │
    ┌──────▼─────┐  ┌──▼──────────┐
    │  Redis     │  │ PostgreSQL  │
    │  (Cache)   │  │ + TimescaleDB│
    └────────────┘  └─────┬────────┘
                           │
                ┌──────────┴──────────┐
                │   Data Storage     │
                │  - Events         │
                │  - Metrics        │
                │  - Dashboards     │
                │  - CRM Data       │
                └─────────────────────┘
                           │
    ┌──────────────────────┼──────────────────────┐
    │                      │                      │
┌───▼────┐  ┌────────▼─────────┐  ┌────────▼─────┐
│CRM-Ultra│  │   Salesforce     │  │   HubSpot    │
│         │  │                  │  │              │
└─────────┘  └──────────────────┘  └──────────────┘
```

## Core Components

### 1. API Layer (Express.js)

**Responsibilities:**
- HTTP request handling
- Authentication and authorization
- Request validation
- Response formatting
- Rate limiting

**Key Files:**
- `src/index.ts` - Application entry point
- `src/routes/` - Route definitions
- `src/middleware/` - Auth, error handling

### 2. Business Logic Layer

**Services:**

#### Event Tracking Service
- Captures user events (page views, searches, conversions)
- Batch processing for performance
- Session management
- Real-time event caching

#### Metrics Service
- KPI recording and retrieval
- Time-series data queries
- Aggregation and pre-computation
- Trending analysis

#### Dashboard Service
- Dashboard CRUD operations
- Widget management
- Role-based templates
- Real-time data population

#### Funnel Service
- Funnel definition and analysis
- Drop-off point identification
- Conversion rate calculation
- Performance tracking over time

#### Cohort Service
- Cohort definition and member management
- Retention analysis
- Activity tracking
- Cohort comparison

#### Alert Service
- Alert rule management
- Condition monitoring
- Multi-channel notifications
- Anomaly detection

#### Report Service
- Report definition and scheduling
- Query execution
- Export (PDF, CSV, JSON)
- Delivery automation

#### CRM Integration Service
- Multi-CRM support
- Data synchronization
- Field mapping
- Conflict resolution

### 3. Data Layer

#### PostgreSQL + TimescaleDB

**Why TimescaleDB?**
- Optimized for time-series data
- Automatic partitioning (hypertables)
- Efficient time-based queries
- Built-in retention policies

**Key Tables:**
- `analytics_events` - Hypertable for event tracking
- `metrics_snapshots` - Metric data points
- `funnel_completions` - Hypertable for funnel data
- `dashboards` - Dashboard definitions
- `crm_integrations` - CRM connection configs
- `leads` / `deals` - Synced CRM data

#### Redis

**Use Cases:**
- Real-time metric caching
- Session storage
- Event batch queue
- Rate limiting counters
- Pub/Sub for real-time updates

### 4. Integration Layer

**CRM Adapters (Abstract Base Pattern):**

```
BaseCRMAdapter (abstract)
    ├── CRMUltraAdapter
    ├── SalesforceAdapter
    ├── HubSpotAdapter
    ├── PipedriveAdapter
    └── MondayAdapter
```

Each adapter implements:
- `connect()` - Test/establish connection
- `syncLeads()` - Sync lead data
- `syncDeals()` - Sync deal data
- `testConnection()` - Validate connection

**External Analytics Integration:**
- Google Analytics 4
- Mixpanel
- Amplitude
- Segment
- Custom webhooks

## Data Flow

### Event Tracking Flow

```
Client → API → Event Tracking Service → Batch Queue → PostgreSQL
                      ↓
                   Redis Cache
```

1. Client sends event to `/api/v1/analytics/track`
2. Event is added to batch queue
3. Batch flushes to PostgreSQL every 5 seconds or 100 events
4. Event is cached in Redis for real-time queries
5. Background jobs process events for aggregations

### Dashboard Data Flow

```
Client → API → Dashboard Service → Metrics Service → PostgreSQL
                                      ↓
                                   Redis Cache
```

1. Client requests dashboard data
2. Dashboard Service loads dashboard definition
3. For each widget, Metrics Service queries data
4. Check Redis cache first
5. If cache miss, query PostgreSQL
6. Cache results in Redis (60s TTL)

### CRM Sync Flow

```
Scheduled Job → CRM Integration Service → CRM Adapter → External CRM API
                                               ↓
                                           PostgreSQL (leads/deals)
```

1. Scheduled job triggers sync (or manual trigger)
2. CRM Integration Service gets adapter for CRM type
3. Adapter fetches data from CRM API
4. Data is mapped and stored in PostgreSQL
5. Sync log is created

### Alert Monitoring Flow

```
Cron Job (every 1 min) → Alert Service → Metrics Service
                               ↓
                         Check Conditions
                               ↓
                         Triggered? → Send Notifications
```

1. Background job checks all active alerts every minute
2. Fetch current metric value
3. Evaluate condition (threshold, percent change, anomaly)
4. If triggered, send notifications via configured channels

## Security Architecture

### Authentication & Authorization

**JWT-Based Authentication:**
- Tokens contain: user_id, role, organization_id, expiration
- Signed with secret key from environment
- Tokens included in Authorization header

**Role-Based Access Control (RBAC):**

| Role | Permissions |
|------|-------------|
| Admin | Full access to all features |
| Dealer | Personal/team dashboards, lead/deal metrics |
| Supplier | Inventory metrics, performance data |
| Viewer | Read-only access to shared dashboards |

### Data Protection

- **Encryption at Rest**: Database encryption (configured in PostgreSQL)
- **Encryption in Transit**: TLS 1.2+ for all external connections
- **Input Validation**: All inputs validated using Joi schemas
- **SQL Injection Prevention**: Parameterized queries throughout
- **Rate Limiting**: 100 requests per 15 minutes per IP

### Audit Trail

All sensitive actions logged to `audit_logs` table:
- Dashboard create/update/delete
- Alert rule changes
- CRM configuration changes
- User authentication events

## Performance Optimization

### Caching Strategy

**Redis Caching:**
- Metric values: 60 seconds TTL
- Dashboard data: 300 seconds TTL (configurable)
- Session data: 24 hours TTL
- Event counters: 7 days TTL

### Database Optimization

**Connection Pooling:**
- Min connections: 2
- Max connections: 20
- Idle timeout: 30 seconds

**Indexing:**
- All foreign keys indexed
- Time-based columns indexed (timestamp, created_at)
- Frequently queried dimensions indexed (GIN for JSONB)

**TimescaleDB Optimization:**
- Hypertables for time-series data
- Continuous aggregates for common queries
- Retention policies for old data

### Batch Processing

**Event Batching:**
- Batch size: 100 events
- Flush interval: 5 seconds
- Reduces database round trips

**Metric Aggregation:**
- Pre-compute aggregates hourly/daily
- Store in `metrics_aggregates` table
- Serve from aggregates instead of raw data

## Scalability

### Horizontal Scaling

**Stateless Services:**
- Application is stateless
- Sessions stored in Redis
- Can scale horizontally behind load balancer

**Load Balancing:**
- Round-robin or least-connections
- Health checks on `/health` endpoint
- Graceful degradation on failures

### Database Scaling

**Read Replicas:**
- Analytics queries can use read replicas
- Writes go to primary
- Reduces load on primary database

**Connection Pooling:**
- PgBouncer for connection management
- Reduces database connection overhead

**Partitioning:**
- TimescaleDB automatically partitions time-series data
- Older partitions can be moved to cold storage

### Redis Scaling

**Sentinel Mode:**
- High availability setup
- Automatic failover
- Write to master, read from replicas

**Cluster Mode:**
- Horizontal scaling
- Data sharding across nodes
- Used for very large deployments

## Monitoring & Observability

### Logging

**Winston Logger:**
- Structured JSON logging
- Log levels: error, warn, info, debug
- Output to: console, file (combined.log, error.log)
- Correlation IDs for request tracing

### Metrics (Internal)

The system monitors its own performance:
- API response times
- Database query times
- Redis hit/miss rates
- Event processing latency
- Error rates

### Health Checks

`/health` endpoint returns:
```json
{
  "status": "healthy",
  "database": "connected",
  "cache": "connected",
  "uptime": 3600.5,
  "timestamp": "2024-01-19T10:00:00Z"
}
```

### Distributed Tracing

For production, implement distributed tracing:
- **Jaeger** or **Zipkin**
- Trace ID in request headers
- Span creation for service calls
- Track cross-service requests

## Disaster Recovery

### Backup Strategy

**Database:**
- Daily full backups: `pg_dump`
- WAL archiving for point-in-time recovery
- Backups retained for 30 days
- Off-site backup storage

**Redis:**
- RDB snapshots every 5 minutes
- AOF for durability
- Backup to off-site storage

### High Availability

**Database:**
- Primary-replica setup
- Automatic failover (Patroni or repmgr)
- Connection failover in application

**Redis:**
- Sentinel for high availability
- Automatic master election
- Client handles failover

**Application:**
- Multiple instances behind load balancer
- Health checks for automatic removal
- Zero-downtime deployments (blue-green or rolling)

## Future Enhancements

### Planned Features
1. **WebSocket Support** - Real-time dashboard updates
2. **Machine Learning** - Predictive analytics for lead scoring and churn
3. **Anomaly Detection** - Statistical analysis for automatic alerts
4. **Data Export API** - Bulk data export for external analysis
5. **Custom SQL Queries** - Allow users to run custom queries safely
6. **Dashboard Sharing** - Public links and embeddable widgets
7. **A/B Testing Analytics** - Track experiment results
8. **Geospatial Analytics** - Location-based insights

### Technical Improvements
1. **GraphQL API** - More flexible query interface
2. **Message Queue** - Kafka or RabbitMQ for event streaming
3. **ClickHouse** - Alternative for ultra-fast analytics queries
4. **Microservices** - Split into smaller, focused services
5. **Multi-tenancy** - Complete tenant isolation

## Technology Decisions

### Why Express.js?
- Mature ecosystem
- Easy to understand
- Large community
- Good middleware support
- Fast enough for most use cases

### Why PostgreSQL + TimescaleDB?
- ACID compliance
- JSON support for flexible schemas
- TimescaleDB optimized for time-series
- Strong SQL capabilities
- Excellent tooling and monitoring

### Why Redis?
- In-memory performance
- Rich data structures
- Built-in TTL support
- Pub/Sub for real-time
- Simple scaling

### Why TypeScript?
- Type safety
- Better IDE support
- Easier refactoring
- Self-documenting code
- Catches errors at compile time
