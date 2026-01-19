# Analytics & Business Metrics System

A comprehensive analytics and business metrics tracking system for the Parts Finder application, providing real-time dashboards, KPI tracking, funnel analysis, cohort analysis, CRM integrations, and custom reporting capabilities.

## Features

### Core Analytics Capabilities
- **Real-Time Event Tracking**: Capture and analyze user events with minimal latency
- **Business Metrics**: Track leads, deals, revenue, conversion rates, and user engagement
- **Performance Metrics**: Monitor API response times, search quality, and system uptime
- **Inventory Metrics**: Track stock levels, turnover rates, and supplier performance

### Dashboards
- **Pre-built Templates**: Executive, Dealer, Supplier, and Admin dashboards
- **Custom Dashboards**: Create personalized dashboards with drag-and-drop widgets
- **Multiple Widget Types**: KPI cards, line charts, bar charts, pie charts, tables, funnels
- **Real-time Updates**: Configurable refresh intervals (default: 5 seconds)

### Advanced Analytics
- **Funnel Analysis**: Track conversion funnels with drop-off identification
- **Cohort Analysis**: Analyze user retention and behavior over time
- **Custom Reports**: Build and schedule reports with flexible query builders
- **Trending Metrics**: Compare current performance with historical data

### Integrations
- **CRM Integrations**: Native support for CRM-Ultra, Salesforce, HubSpot, Pipedrive, Monday.com
- **External Analytics**: Connect with Google Analytics 4, Mixpanel, Amplitude, Segment
- **Custom Webhooks**: Integration with any external service

### Alerting
- **Custom Alert Rules**: Threshold-based, percent-change, and anomaly detection
- **Multiple Channels**: Email, Webhook, Slack, SMS, In-app notifications
- **Real-time Monitoring**: Check metrics every minute with configurable severity levels

## Tech Stack

- **Backend**: Node.js with Express.js
- **Database**: PostgreSQL with TimescaleDB for time-series data
- **Cache**: Redis for real-time metrics
- **Authentication**: JWT with role-based access control (RBAC)
- **Logging**: Winston for structured logging
- **Job Scheduling**: node-cron for scheduled tasks

## Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Run database migrations:
```bash
npm run migrate
```

4. Start the development server:
```bash
npm run dev
```

5. Build for production:
```bash
npm run build
npm start
```

## API Endpoints

### Event Tracking
- `POST /api/v1/analytics/track` - Track a single event
- `POST /api/v1/analytics/track/batch` - Track multiple events
- `POST /api/v1/analytics/sessions/start` - Start a user session
- `POST /api/v1/analytics/sessions/:sessionId/end` - End a user session
- `POST /api/v1/analytics/page-view` - Record a page view

### Metrics
- `GET /api/v1/analytics/metrics/:metricKey` - Get metric data
- `GET /api/v1/analytics/metrics/:metricKey/current` - Get current metric value
- `GET /api/v1/analytics/metrics/:metricKey/trending` - Get trending metric
- `GET /api/v1/analytics/metrics/:metricKey/by-dimension/:dimension` - Get metrics by dimension
- `POST /api/v1/analytics/metrics/bulk` - Get multiple metrics
- `POST /api/v1/analytics/metrics` - Record a metric
- `POST /api/v1/analytics/metrics/batch` - Record multiple metrics

### Dashboards
- `GET /api/v1/analytics/dashboards` - List dashboards
- `GET /api/v1/analytics/dashboards/templates` - Get dashboard templates
- `GET /api/v1/analytics/dashboards/:dashboardId` - Get dashboard
- `GET /api/v1/analytics/dashboards/:dashboardId/data` - Get dashboard with data
- `POST /api/v1/analytics/dashboards` - Create dashboard
- `PUT /api/v1/analytics/dashboards/:dashboardId` - Update dashboard
- `DELETE /api/v1/analytics/dashboards/:dashboardId` - Delete dashboard
- `POST /api/v1/analytics/dashboards/:templateId/clone` - Clone template

### Widgets
- `POST /api/v1/analytics/dashboards/:dashboardId/widgets` - Create widget
- `PUT /api/v1/analytics/widgets/:widgetId` - Update widget
- `DELETE /api/v1/analytics/widgets/:widgetId` - Delete widget

### Funnels
- `GET /api/v1/analytics/funnels` - List funnels
- `GET /api/v1/analytics/funnels/:funnelId` - Get funnel
- `GET /api/v1/analytics/funnels/:funnelId/analyze` - Analyze funnel
- `GET /api/v1/analytics/funnels/:funnelId/dropoff/:stepIndex` - Get drop-off details
- `GET /api/v1/analytics/funnels/:funnelId/performance` - Get funnel performance
- `POST /api/v1/analytics/funnels` - Create funnel
- `DELETE /api/v1/analytics/funnels/:funnelId` - Delete funnel
- `POST /api/v1/analytics/funnels/:funnelId/track` - Track funnel completion

### Cohorts
- `GET /api/v1/analytics/cohorts` - List cohorts
- `GET /api/v1/analytics/cohorts/:cohortId` - Get cohort
- `GET /api/v1/analytics/cohorts/:cohortId/retention` - Analyze cohort retention
- `POST /api/v1/analytics/cohorts/compare` - Compare cohorts
- `GET /api/v1/analytics/cohorts/:cohortId/metrics` - Get cohort metrics
- `GET /api/v1/analytics/cohorts/top` - Get top performing cohorts
- `POST /api/v1/analytics/cohorts` - Create cohort
- `DELETE /api/v1/analytics/cohorts/:cohortId` - Delete cohort

### Alerts
- `GET /api/v1/analytics/alerts` - List alert rules
- `GET /api/v1/analytics/alerts/:alertId` - Get alert rule
- `POST /api/v1/analytics/alerts` - Create alert rule
- `PUT /api/v1/analytics/alerts/:alertId` - Update alert rule
- `DELETE /api/v1/analytics/alerts/:alertId` - Delete alert rule
- `POST /api/v1/analytics/alerts/:alertId/check` - Check alert condition
- `GET /api/v1/analytics/alerts/:alertId/notifications` - Get alert notifications

### CRM Integration
- `GET /api/v1/analytics/crm` - List CRM integrations
- `POST /api/v1/analytics/crm/connect` - Connect CRM
- `GET /api/v1/analytics/crm/:integrationId` - Get CRM integration
- `PUT /api/v1/analytics/crm/:integrationId` - Update CRM integration
- `DELETE /api/v1/analytics/crm/:integrationId` - Delete CRM integration
- `POST /api/v1/analytics/crm/:integrationId/test` - Test connection
- `POST /api/v1/analytics/crm/:integrationId/sync` - Trigger sync
- `GET /api/v1/analytics/crm/:integrationId/sync-logs` - Get sync logs
- `GET /api/v1/analytics/crm/:integrationId/statistics` - Get sync statistics

### Reports
- `GET /api/v1/analytics/reports` - List reports
- `GET /api/v1/analytics/reports/:reportId` - Get report
- `POST /api/v1/analytics/reports/:reportId/run` - Run report
- `GET /api/v1/analytics/reports/:reportId/history` - Get report history
- `POST /api/v1/analytics/reports` - Create report
- `PUT /api/v1/analytics/reports/:reportId` - Update report
- `DELETE /api/v1/analytics/reports/:reportId` - Delete report
- `POST /api/v1/analytics/reports/:reportId/export` - Export report

## Database Schema

The system uses PostgreSQL with TimescaleDB extension for time-series optimization. Key tables include:

- `analytics_events` - Event tracking with time-series optimization
- `metrics_snapshots` - Metric data points
- `metrics_aggregates` - Pre-aggregated metrics for performance
- `dashboards` - Dashboard definitions
- `dashboard_widgets` - Widget configurations
- `funnels` - Funnel definitions
- `funnel_completions` - Funnel step completions
- `cohorts` - Cohort definitions
- `cohort_members` - Cohort membership
- `cohort_activity` - User activity tracking
- `reports` - Report definitions
- `report_history` - Report execution history
- `alert_rules` - Alert rule definitions
- `alert_notifications` - Alert notification history
- `crm_integrations` - CRM connection configurations
- `crm_sync_logs` - CRM synchronization logs
- `leads` - Lead data from CRMs
- `deals` - Deal data from CRMs

See `src/database/schema/analytics.sql` for the complete schema.

## Role-Based Access Control

### Admin
- Full access to all dashboards and metrics
- Manage all CRM integrations
- Manage external analytics connections
- Create/delete any dashboard
- Access audit logs

### Dealer
- View personal and team dashboards
- Access lead/deal metrics
- View conversion metrics
- Export personal reports

### Supplier
- View inventory metrics
- Track order fulfillment
- View demand forecasting
- Access performance scorecards

### Viewer
- Read-only access to shared dashboards

## Configuration

Key environment variables:

```env
# Server
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/parts_finder_analytics

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# CRM-Ultra
CRM_ULTRA_API_URL=https://api.crm-ultra.com/v1
CRM_ULTRA_API_KEY=your-api-key

# Google Analytics 4
GA4_MEASUREMENT_ID=G-XXXXXXXXXX
GA4_API_SECRET=your-secret

# Mixpanel
MIXPANEL_PROJECT_TOKEN=your-token

# Segment
SEGMENT_WRITE_KEY=your-write-key
```

## Testing

```bash
npm test
npm run test:watch
```

## Logging

Logs are written to:
- Console (structured JSON in production)
- `logs/combined.log` - All logs
- `logs/error.log` - Error logs only

Log level can be configured with `LOG_LEVEL` environment variable (`debug`, `info`, `warn`, `error`).

## Performance Considerations

- Event batching: Events are batched (100 events or 5 seconds) before database insertion
- Caching: Metrics are cached in Redis for 60 seconds by default
- Time-series optimization: TimescaleDB hypertables for efficient time-based queries
- Pre-aggregation: Metrics are aggregated for common queries
- Connection pooling: Database connections are pooled for optimal performance

## License

MIT
