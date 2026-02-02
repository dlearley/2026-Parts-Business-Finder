# Phase 16.2: Core Analytics Dashboard

A production-grade, real-time analytics dashboard providing visibility into parts popularity, search trends, customer behavior, conversion metrics, and vendor performance.

## Overview

This project implements a comprehensive analytics dashboard system with:
- 6 pre-built dashboard types (Executive, Parts, Search, Funnel, Vendor, Financial)
- Real-time metrics from ClickHouse data warehouse
- Interactive charts and visualizations
- Dashboard customization and sharing
- Export capabilities (PDF, CSV, Excel)
- KPI alerts and scheduled reports
- Role-based access control

## Architecture

```
┌─────────────────────────────────────────┐
│    Frontend (React + TypeScript)       │
│    - Dashboard viewer                   │
│    - Interactive charts (Recharts)      │
│    - Filters & date range selectors     │
└──────────────┬──────────────────────────┘
               │
┌──────────────┴──────────────────────────┐
│    API Layer (Express + TypeScript)     │
│    - Dashboard CRUD operations          │
│    - Metrics aggregation & queries      │
│    - Export & reporting services        │
│    - Alert management                   │
└──────────────┬──────────────────────────┘
               │
┌──────────────┴──────────────────────────┐
│    Data Layer                           │
│    - PostgreSQL (dashboard metadata)    │
│    - ClickHouse (analytics data)        │
│    - Redis (caching)                    │
└─────────────────────────────────────────┘
```

## Tech Stack

### Backend
- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Databases**: 
  - PostgreSQL (dashboard configurations)
  - ClickHouse (analytics metrics)
  - Redis (query caching)
- **Validation**: Zod
- **Authentication**: JWT
- **Export**: PDFKit, Puppeteer

### Frontend
- **Framework**: React 18
- **Language**: TypeScript
- **Build Tool**: Vite
- **Charts**: Recharts
- **Tables**: TanStack Table
- **State**: Zustand
- **Styling**: Tailwind CSS
- **Routing**: React Router

## Getting Started

### Prerequisites

- Node.js 18 or higher
- PostgreSQL 14 or higher
- ClickHouse 23 or higher
- Redis 7 or higher

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd auto-parts-analytics
```

2. Install dependencies:
```bash
npm install
```

3. Set up databases:

**PostgreSQL:**
```bash
psql -U postgres -d analytics_dashboard -f database/schema.sql
```

**ClickHouse:**
```bash
clickhouse-client --query "CREATE DATABASE IF NOT EXISTS analytics"
clickhouse-client --database analytics < database/clickhouse-schema.sql
```

4. Configure environment variables:

```bash
cd apps/api
cp .env.example .env
# Edit .env with your database credentials
```

5. Start the services:

```bash
# Start API server
npm run dev

# In another terminal, start frontend
cd apps/web
npm run dev
```

6. Open your browser to `http://localhost:3000`

## Project Structure

```
.
├── apps/
│   ├── api/                 # Backend API service
│   │   ├── src/
│   │   │   ├── routes/      # API endpoints
│   │   │   ├── services/    # Business logic
│   │   │   ├── middleware/  # Express middleware
│   │   │   ├── db/          # Database connections
│   │   │   └── config/      # Configuration
│   │   └── package.json
│   └── web/                 # Frontend React app
│       ├── src/
│       │   ├── pages/       # Page components
│       │   ├── components/  # Reusable components
│       │   ├── services/    # API clients
│       │   └── stores/      # State management
│       └── package.json
├── database/
│   ├── schema.sql           # PostgreSQL schema
│   └── clickhouse-schema.sql # ClickHouse schema
├── package.json             # Root package.json
└── turbo.json              # Turborepo config
```

## API Documentation

### Dashboard Endpoints

#### List Dashboards
```
GET /api/v1/dashboards
Response: { status: 'success', data: Dashboard[], count: number }
```

#### Get Dashboard
```
GET /api/v1/dashboards/:id
Response: { status: 'success', data: Dashboard }
```

#### Create Dashboard
```
POST /api/v1/dashboards
Body: { name, description?, dashboard_type, config? }
Response: { status: 'success', data: Dashboard }
```

#### Update Dashboard
```
PUT /api/v1/dashboards/:id
Body: { name?, description?, config? }
Response: { status: 'success', data: Dashboard }
```

#### Delete Dashboard
```
DELETE /api/v1/dashboards/:id
Response: { status: 'success', message: string }
```

#### Share Dashboard
```
POST /api/v1/dashboards/:id/share
Body: { shares: [{ shared_with_user_id?, shared_with_team_id?, permission }] }
Response: { status: 'success', message: string }
```

### Metrics Endpoints

#### Get Metric Data
```
GET /api/v1/metrics/:metric_key
Query: { start_date, end_date, granularity?, filters? }
Response: { status: 'success', data: MetricResult }
```

Available metrics:
- `total_revenue` - Total revenue over time
- `total_orders` - Order count over time
- `average_order_value` - Average order value
- `active_customers` - Active customer count
- `search_volume` - Search volume over time
- `conversion_rate` - Search to order conversion rate

#### Get Conversion Funnel
```
GET /api/v1/metrics/conversions/funnel
Query: { start_date, end_date, filters? }
Response: { status: 'success', data: { steps, total_conversion_rate } }
```

#### Get Trending Parts
```
GET /api/v1/metrics/trending/parts
Query: { limit?, timeframe?, metric? }
Response: { status: 'success', data: { parts, timeframe, metric } }
```

#### Get Vendor Performance
```
GET /api/v1/metrics/vendor/performance
Query: { start_date, end_date, filters? }
Response: { status: 'success', data: { vendors } }
```

#### Get Top Search Queries
```
GET /api/v1/metrics/search/top-queries
Query: { limit?, timeframe? }
Response: { status: 'success', data: { queries, timeframe } }
```

### Export Endpoints

#### Export Dashboard
```
POST /api/v1/export/dashboard/:id
Body: { format: 'pdf'|'csv'|'xlsx', widgets? }
Response: { status: 'success', data: { export_id, download_url, expires_at } }
```

### Alert Endpoints

#### List Alerts
```
GET /api/v1/alerts
Response: { status: 'success', data: Alert[] }
```

#### Create Alert
```
POST /api/v1/alerts
Body: { metric_key, condition, threshold, notify_via }
Response: { status: 'success', data: Alert }
```

#### Update Alert
```
PUT /api/v1/alerts/:id
Body: { metric_key?, condition?, threshold?, notify_via? }
Response: { status: 'success', data: Alert }
```

#### Delete Alert
```
DELETE /api/v1/alerts/:id
Response: { status: 'success', message: string }
```

#### Toggle Alert
```
POST /api/v1/alerts/:id/toggle
Response: { status: 'success', data: Alert }
```

### Report Endpoints

#### List Scheduled Reports
```
GET /api/v1/reports/scheduled
Response: { status: 'success', data: ScheduledReport[] }
```

#### Schedule Report
```
POST /api/v1/reports/schedule
Body: { dashboard_id, frequency, delivery_emails?, delivery_slack_channels?, widget_ids? }
Response: { status: 'success', data: ScheduledReport }
```

#### Update Scheduled Report
```
PUT /api/v1/reports/scheduled/:id
Body: { frequency?, delivery_emails?, delivery_slack_channels?, widget_ids? }
Response: { status: 'success', data: ScheduledReport }
```

#### Delete Scheduled Report
```
DELETE /api/v1/reports/scheduled/:id
Response: { status: 'success', message: string }
```

## Dashboard Types

### 1. Executive Dashboard
High-level KPIs for leadership:
- Total revenue (MTD, YTD)
- Total orders
- Average order value
- Active customers
- Revenue trends
- Top selling parts

### 2. Parts Performance Dashboard
Track parts metrics:
- Parts by popularity
- Search volume per part
- Conversion rate per part
- Average ratings
- Stock availability
- Price trends

### 3. Search & Discovery Dashboard
Search analytics:
- Total searches
- Top search queries
- Zero-result searches
- Search refinement rates
- Filter usage
- Search quality metrics

### 4. Customer Behavior Dashboard
Customer journey analysis:
- Conversion funnel
- Abandonment rates
- Customer lifetime value
- Repeat purchase rate
- Cohort analysis
- Journey paths

### 5. Vendor Intelligence Dashboard
Vendor performance:
- Revenue by vendor
- Performance scores
- Lead times
- Availability rates
- Quality metrics
- Price competitiveness

### 6. Revenue & Financial Dashboard
Financial metrics:
- Total revenue trends
- Revenue by category/vendor
- Gross margins
- Payment success rates
- Refund rates
- Profitability

## Caching Strategy

### Query Result Cache (Redis)
- Duration: 5-60 minutes based on refresh rate
- Key format: `metrics:{metric_key}:{filters_hash}:{date_range}`
- Invalidation: TTL expiry + manual refresh
- Target hit rate: > 80%

### Materialized Views (ClickHouse)
- Refresh: Hourly
- Tables: `trending_parts_mv`, `search_trends_mv`, `conversion_funnel_mv`, `vendor_performance_mv`
- Purpose: Pre-aggregate heavy queries for faster dashboard loads

## Performance Targets

| Metric | Target |
|--------|--------|
| Dashboard initial load | < 2 seconds (P95) |
| Chart rendering | < 1 second per chart |
| Filter application | < 500ms |
| Query timeout | 30 seconds max |
| Cache hit rate | > 80% |
| API response time | < 500ms (P95) |

## Security

- **Authentication**: JWT tokens
- **Authorization**: Role-based dashboard access
- **Audit Logging**: All dashboard views/exports logged
- **Data Masking**: PII fields hidden for non-admin users
- **Encryption**: TLS in transit, AES-256 at rest
- **Rate Limiting**: 100 queries/min per user

## Monitoring

Key metrics to monitor:
- Dashboard load time
- Query execution time
- Cache hit ratio
- Error rates
- API availability
- Data freshness
- User engagement

## Development

### Run Tests
```bash
npm run test
```

### Type Checking
```bash
npm run typecheck
```

### Linting
```bash
npm run lint
```

### Build for Production
```bash
npm run build
```

## Deployment

### Docker Deployment
```bash
docker-compose up -d
```

### Manual Deployment
1. Build frontend: `cd apps/web && npm run build`
2. Build backend: `cd apps/api && npm run build`
3. Start services with process manager (PM2)
4. Configure reverse proxy (Nginx)

## Environment Variables

See `apps/api/.env.example` for complete list of environment variables.

## Troubleshooting

### Dashboard loads slowly
- Check ClickHouse query performance
- Verify Redis cache is working
- Check materialized view refresh status

### Metrics not updating
- Check ClickHouse data pipeline
- Verify event streaming is active
- Check materialized view refresh schedules

### Authentication errors
- Verify JWT_SECRET is set
- Check token expiration settings
- Ensure authorization headers are correct

## Contributing

1. Create a feature branch
2. Make your changes
3. Write tests
4. Submit a pull request

## License

Proprietary - All rights reserved

## Support

For issues or questions, contact the development team.
