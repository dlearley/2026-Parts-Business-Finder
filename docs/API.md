# API Documentation - Analytics & Business Metrics System

Base URL: `http://localhost:3000/api/v1`

All endpoints return JSON responses with the following structure:
```json
{
  "success": true|false,
  "data": {...},          // Present on success
  "error": "string",      // Present on error
  "message": "string",    // Optional message
  "pagination": {...}     // Present on paginated responses
}
```

## Authentication

Most endpoints require authentication via JWT bearer token:

```
Authorization: Bearer <your-jwt-token>
```

Event tracking endpoints support optional authentication.

---

## Event Tracking

### Track Event
Track a single analytics event.

**Endpoint:** `POST /analytics/track`

**Authentication:** Optional

**Request Body:**
```json
{
  "event_type": "page_view|search|lead_created|deal_won|custom",
  "user_id": "uuid",
  "session_id": "uuid",
  "properties": {
    "page": "/products",
    "referrer": "https://google.com"
  },
  "context": {
    "ip_address": "192.168.1.1",
    "user_agent": "Mozilla/5.0..."
  },
  "timestamp": "2024-01-19T10:00:00Z"  // Optional, defaults to now
}
```

**Response:** 201 Created
```json
{
  "success": true,
  "data": {
    "event_id": "uuid"
  },
  "message": "Event tracked successfully"
}
```

### Track Batch Events
Track multiple events at once.

**Endpoint:** `POST /analytics/track/batch`

**Authentication:** Optional

**Request Body:**
```json
{
  "events": [
    { "event_type": "page_view", "properties": {"page": "/home"} },
    { "event_type": "search", "properties": {"query": "brake pads"} }
  ]
}
```

**Response:** 201 Created

### Start Session
Start a new user session.

**Endpoint:** `POST /analytics/sessions/start`

**Authentication:** Optional

**Request Body:**
```json
{
  "user_id": "uuid",           // Optional
  "landing_page": "/products"   // Optional
}
```

**Response:** 201 Created
```json
{
  "success": true,
  "data": {
    "session_id": "uuid"
  }
}
```

### End Session
End a user session.

**Endpoint:** `POST /analytics/sessions/:sessionId/end`

**Authentication:** Optional

**Response:** 200 OK

### Record Page View
Record a page view event.

**Endpoint:** `POST /analytics/page-view`

**Authentication:** Optional

**Request Body:**
```json
{
  "session_id": "uuid",
  "page": "/products/123",
  "user_id": "uuid"
}
```

**Response:** 200 OK

### Get Events by Type
Retrieve events filtered by type and date range.

**Endpoint:** `GET /analytics/events/:eventType`

**Query Parameters:**
- `from` (ISO 8601 date) - Start date, default: 7 days ago
- `to` (ISO 8601 date) - End date, default: now
- `limit` (integer) - Max results, default: 100
- `offset` (integer) - Pagination offset, default: 0

**Response:** 200 OK
```json
{
  "success": true,
  "data": [
    {
      "event_id": "uuid",
      "event_type": "search",
      "user_id": "uuid",
      "properties": {...},
      "timestamp": "2024-01-19T10:00:00Z"
    }
  ]
}
```

---

## Metrics

### Get Metric Data
Retrieve metric data for a time range.

**Endpoint:** `GET /analytics/metrics/:metricKey`

**Query Parameters:**
- `from` (ISO 8601 date) - Start date
- `to` (ISO 8601 date) - End date
- `dimensions` (array) - Dimension names to include
- `aggregation` (sum|avg|count|min|max) - Aggregation type
- `time_bucket` (minute|hour|day|week|month) - Time bucket size

**Response:** 200 OK
```json
{
  "success": true,
  "data": [
    {
      "timestamp": "2024-01-19T00:00:00Z",
      "value": 1234.56,
      "dimensions": {"category": "brakes"}
    }
  ]
}
```

### Get Current Metric Value
Get the most recent value for a metric.

**Endpoint:** `GET /analytics/metrics/:metricKey/current`

**Query Parameters:**
- `dimensions` (JSON object) - Filter by dimensions

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "value": 1234.56
  }
}
```

### Get Trending Metric
Get metric with trend analysis comparing to previous period.

**Endpoint:** `GET /analytics/metrics/:metricKey/trending`

**Query Parameters:**
- `from` (ISO 8601 date) - Current period start
- `to` (ISO 8601 date) - Current period end

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "metric_key": "total_revenue",
    "current_value": 50000,
    "previous_value": 45000,
    "change_percent": 11.11,
    "trend": "up|down|stable",
    "data_points": [...]
  }
}
```

### Get Metrics by Dimension
Get metric breakdown by a specific dimension.

**Endpoint:** `GET /analytics/metrics/:metricKey/by-dimension/:dimension`

**Query Parameters:**
- `from` (ISO 8601 date) - Start date
- `to` (ISO 8601 date) - End date
- `aggregation` (sum|avg|count|min|max) - Aggregation type

**Response:** 200 OK
```json
{
  "success": true,
  "data": [
    {
      "dimension_value": "brakes",
      "value": 15000
    },
    {
      "dimension_value": "suspension",
      "value": 12000
    }
  ]
}
```

### Bulk Metrics Query
Query multiple metrics at once.

**Endpoint:** `POST /analytics/metrics/bulk`

**Request Body:**
```json
{
  "queries": [
    {
      "metric_key": "total_leads",
      "time_range": {"start": "2024-01-01", "end": "2024-01-31"},
      "aggregation_type": "sum"
    },
    {
      "metric_key": "total_deals",
      "time_range": {"start": "2024-01-01", "end": "2024-01-31"},
      "aggregation_type": "sum"
    }
  ]
}
```

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "total_leads": [...],
    "total_deals": [...]
  }
}
```

### Record Metric
Record a metric value.

**Endpoint:** `POST /analytics/metrics`

**Request Body:**
```json
{
  "metric_key": "total_revenue",
  "value": 1234.56,
  "dimensions": {"category": "brakes"},
  "tags": {"source": "crm"},
  "organization_id": "uuid",
  "user_id": "uuid"
}
```

**Response:** 201 Created

---

## Dashboards

### List Dashboards
Get user's dashboards with optional filtering.

**Endpoint:** `GET /analytics/dashboards`

**Authentication:** Required

**Query Parameters:**
- `template_type` (executive|dealer|supplier|admin|custom) - Filter by template
- `page` (integer) - Page number, default: 1
- `limit` (integer) - Items per page, default: 20

**Response:** 200 OK
```json
{
  "success": true,
  "data": [
    {
      "dashboard_id": "uuid",
      "name": "Executive Overview",
      "template_type": "executive",
      "owner_id": "uuid",
      "is_public": true,
      "settings": {...}
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 5,
    "totalPages": 1
  }
}
```

### Get Dashboard Templates
Get available dashboard templates.

**Endpoint:** `GET /analytics/dashboards/templates`

**Authentication:** Required

**Response:** 200 OK

### Get Dashboard
Get a specific dashboard by ID.

**Endpoint:** `GET /analytics/dashboards/:dashboardId`

**Authentication:** Required

**Response:** 200 OK

### Get Dashboard Data
Get dashboard with all widget data populated.

**Endpoint:** `GET /analytics/dashboards/:dashboardId/data`

**Authentication:** Required

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "dashboard_id": "uuid",
    "name": "Executive Dashboard",
    "widgets": [
      {
        "widget_id": "uuid",
        "widget_type": "kpi_card",
        "title": "Total Revenue",
        "data": {
          "current": 50000,
          "previous": 45000,
          "change_percent": 11.11
        }
      }
    ]
  }
}
```

### Create Dashboard
Create a new dashboard.

**Endpoint:** `POST /analytics/dashboards`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "My Custom Dashboard",
  "description": "Personal dashboard",
  "template_type": "custom",
  "is_public": false,
  "layout": [],
  "settings": {},
  "refresh_interval_seconds": 300,
  "widgets": []
}
```

**Response:** 201 Created

### Update Dashboard
Update an existing dashboard.

**Endpoint:** `PUT /analytics/dashboards/:dashboardId`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "Updated Name",
  "is_public": true,
  "refresh_interval_seconds": 60
}
```

**Response:** 200 OK

### Delete Dashboard
Delete a dashboard.

**Endpoint:** `DELETE /analytics/dashboards/:dashboardId`

**Authentication:** Required

**Response:** 200 OK

### Clone Template
Clone a dashboard template.

**Endpoint:** `POST /analytics/dashboards/:templateId/clone`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "My Executive Dashboard"
}
```

**Response:** 201 Created

### Create Widget
Add a widget to a dashboard.

**Endpoint:** `POST /analytics/dashboards/:dashboardId/widgets`

**Authentication:** Required

**Request Body:**
```json
{
  "widget_type": "kpi_card|line_chart|bar_chart|pie_chart|table",
  "title": "Total Revenue",
  "position_x": 0,
  "position_y": 0,
  "width": 4,
  "height": 3,
  "config": {
    "label": "Total Revenue",
    "format": "currency",
    "show_trend": true
  },
  "query_config": {
    "metric_key": "total_revenue",
    "time_range": {"from": "2024-01-01", "to": "2024-01-31"},
    "aggregation_type": "sum"
  }
}
```

**Response:** 201 Created

---

## Funnels

### List Funnels
Get user's funnels.

**Endpoint:** `GET /analytics/funnels`

**Authentication:** Required

**Response:** 200 OK

### Get Funnel
Get a specific funnel.

**Endpoint:** `GET /analytics/funnels/:funnelId`

**Authentication:** Required

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "funnel_id": "uuid",
    "name": "Lead to Deal Conversion",
    "steps": [
      {"step_index": 0, "step_name": "Lead Created", "event_type": "lead_created"},
      {"step_index": 1, "step_name": "Contacted", "event_type": "lead_contacted"},
      {"step_index": 2, "step_name": "Deal Won", "event_type": "deal_won"}
    ]
  }
}
```

### Analyze Funnel
Analyze funnel conversion rates.

**Endpoint:** `GET /analytics/funnels/:funnelId/analyze`

**Authentication:** Required

**Query Parameters:**
- `from` (ISO 8601 date) - Start date
- `to` (ISO 8601 date) - End date

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "funnel_id": "uuid",
    "funnel_name": "Lead to Deal",
    "total_users": 1000,
    "overall_conversion_rate": 15.5,
    "steps": [
      {
        "step_index": 0,
        "step_name": "Lead Created",
        "users": 1000,
        "conversion_rate": 100,
        "drop_off_count": 200,
        "drop_off_rate": 20
      }
    ],
    "drop_off_points": [...]
  }
}
```

### Get Drop-off Details
Get details about users who dropped off at a specific step.

**Endpoint:** `GET /analytics/funnels/:funnelId/dropoff/:stepIndex`

**Authentication:** Required

**Response:** 200 OK

### Get Funnel Performance
Get funnel performance over time.

**Endpoint:** `GET /analytics/funnels/:funnelId/performance`

**Authentication:** Required

**Query Parameters:**
- `from` (ISO 8601 date) - Start date
- `to` (ISO 8601 date) - End date
- `time_bucket` (day|week) - Time bucket size

**Response:** 200 OK

### Create Funnel
Create a new funnel.

**Endpoint:** `POST /analytics/funnels`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "Purchase Funnel",
  "description": "Track users from search to purchase",
  "steps": [
    {"step_index": 0, "step_name": "Search", "event_type": "search"},
    {"step_index": 1, "step_name": "View Product", "event_type": "product_view"},
    {"step_index": 2, "step_name": "Add to Cart", "event_type": "add_to_cart"},
    {"step_index": 3, "step_name": "Purchase", "event_type": "deal_won"}
  ],
  "window_days": 30
}
```

**Response:** 201 Created

### Track Funnel Completion
Track a user completing a funnel step.

**Endpoint:** `POST /analytics/funnels/:funnelId/track`

**Authentication:** Required

**Request Body:**
```json
{
  "user_id": "uuid",
  "session_id": "uuid",
  "step_index": 2,
  "step_event_type": "add_to_cart",
  "properties": {"product_id": "123"}
}
```

**Response:** 200 OK

---

## Cohorts

### List Cohorts
Get user's cohorts.

**Endpoint:** `GET /analytics/cohorts`

**Authentication:** Required

**Response:** 200 OK

### Get Cohort
Get a specific cohort.

**Endpoint:** `GET /analytics/cohorts/:cohortId`

**Authentication:** Required

**Response:** 200 OK

### Analyze Cohort Retention
Get retention analysis for a cohort.

**Endpoint:** `GET /analytics/cohorts/:cohortId/retention`

**Authentication:** Required

**Query Parameters:**
- `periods` (integer) - Number of periods to analyze, default: 12
- `period_type` (day|week|month) - Period type, default: week

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "cohort_id": "uuid",
    "cohort_name": "January Signups",
    "cohort_date": "2024-01-01",
    "total_members": 500,
    "retention": [
      {"period": 0, "active_users": 500, "retention_rate": 100},
      {"period": 1, "active_users": 400, "retention_rate": 80},
      {"period": 2, "active_users": 350, "retention_rate": 70}
    ]
  }
}
```

### Compare Cohorts
Compare multiple cohorts.

**Endpoint:** `POST /analytics/cohorts/compare`

**Authentication:** Required

**Request Body:**
```json
{
  "cohort_ids": ["uuid-1", "uuid-2", "uuid-3"],
  "period_type": "week"
}
```

**Response:** 200 OK

### Get Cohort Metrics
Get custom metrics for a cohort.

**Endpoint:** `GET /analytics/cohorts/:cohortId/metrics`

**Authentication:** Required

**Query Parameters:**
- `metric_names` (JSON array) - List of metric names
- `period_type` (day|week|month) - Period type
- `periods` (integer) - Number of periods

**Response:** 200 OK

### Get Top Performing Cohorts
Get cohorts with highest retention.

**Endpoint:** `GET /analytics/cohorts/top`

**Authentication:** Required

**Query Parameters:**
- `period_type` (day|week|month) - Period type
- `periods` (integer) - Number of periods to analyze
- `limit` (integer) - Number of cohorts to return

**Response:** 200 OK

### Create Cohort
Create a new cohort.

**Endpoint:** `POST /analytics/cohorts`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "January Signups",
  "definition": {
    "type": "signup_date|first_purchase|custom_event",
    "event_type": "user_signup",
    "filters": {"source": "organic"}
  },
  "cohort_date": "2024-01-01"
}
```

**Response:** 201 Created

---

## Alerts

### List Alerts
Get user's alert rules.

**Endpoint:** `GET /analytics/alerts`

**Authentication:** Required

**Query Parameters:**
- `is_active` (boolean) - Filter by active status
- `severity` (info|warning|critical) - Filter by severity
- `page` (integer) - Page number
- `limit` (integer) - Items per page

**Response:** 200 OK

### Create Alert Rule
Create a new alert rule.

**Endpoint:** `POST /analytics/alerts`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "Revenue Drop Alert",
  "description": "Alert when revenue drops below threshold",
  "metric_key": "total_revenue",
  "rule_type": "threshold",
  "condition_config": {
    "operator": "lt",
    "threshold": 10000
  },
  "severity": "critical",
  "notification_channels": [
    {
      "type": "email",
      "config": {"recipients": ["admin@example.com"]}
    },
    {
      "type": "slack",
      "config": {"webhook_url": "https://hooks.slack.com/..."}
    }
  ]
}
```

**Response:** 201 Created

### Update Alert Rule
Update an alert rule.

**Endpoint:** `PUT /analytics/alerts/:alertId`

**Authentication:** Required

**Response:** 200 OK

### Delete Alert Rule
Delete an alert rule.

**Endpoint:** `DELETE /analytics/alerts/:alertId`

**Authentication:** Required

**Response:** 200 OK

### Check Alert Condition
Manually trigger an alert check.

**Endpoint:** `POST /analytics/alerts/:alertId/check`

**Authentication:** Required

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "triggered": true
  }
}
```

### Get Alert Notifications
Get notification history for an alert.

**Endpoint:** `GET /analytics/alerts/:alertId/notifications`

**Authentication:** Required

**Response:** 200 OK

---

## CRM Integration

### List CRM Integrations
Get all CRM integrations for an organization.

**Endpoint:** `GET /analytics/crm`

**Authentication:** Required

**Query Parameters:**
- `organization_id` (UUID) - Organization ID
- `crm_type` (crm_ultra|salesforce|hubspot|pipedrive|monday) - Filter by CRM type

**Response:** 200 OK

### Connect CRM
Connect a new CRM system.

**Endpoint:** `POST /analytics/crm/connect`

**Authentication:** Required

**Request Body:**
```json
{
  "organization_id": "uuid",
  "crm_type": "salesforce",
  "name": "My Salesforce",
  "config": {
    "accessToken": "...",
    "instanceUrl": "https://mycompany.my.salesforce.com"
  },
  "field_mappings": {
    "FirstName": "first_name",
    "LastName": "last_name"
  },
  "sync_settings": {
    "sync_interval_minutes": 60,
    "auto_sync": true,
    "conflict_resolution": "server_wins",
    "entities": ["leads", "deals"]
  }
}
```

**Response:** 201 Created

### Test Connection
Test CRM connection.

**Endpoint:** `POST /analytics/crm/:integrationId/test`

**Authentication:** Required

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "success": true
  }
}
```

### Trigger Sync
Manually trigger a CRM sync.

**Endpoint:** `POST /analytics/crm/:integrationId/sync`

**Authentication:** Required

**Request Body:**
```json
{
  "sync_type": "manual"
}
```

**Response:** 200 OK

### Get Sync Logs
Get sync history for an integration.

**Endpoint:** `GET /analytics/crm/:integrationId/sync-logs`

**Authentication:** Required

**Response:** 200 OK

### Get Sync Statistics
Get sync statistics for an integration.

**Endpoint:** `GET /analytics/crm/:integrationId/statistics`

**Authentication:** Required

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "totalSyncs": 100,
    "successfulSyncs": 95,
    "failedSyncs": 5,
    "lastSyncAt": "2024-01-19T10:00:00Z",
    "totalRecordsProcessed": 50000
  }
}
```

---

## Reports

### List Reports
Get user's reports.

**Endpoint:** `GET /analytics/reports`

**Authentication:** Required

**Query Parameters:**
- `is_active` (boolean) - Filter by active status
- `page` (integer) - Page number
- `limit` (integer) - Items per page

**Response:** 200 OK

### Create Report
Create a new scheduled report.

**Endpoint:** `POST /analytics/reports`

**Authentication:** Required

**Request Body:**
```json
{
  "name": "Weekly Sales Report",
  "description": "Weekly sales performance summary",
  "query_config": {
    "metrics": ["total_revenue", "total_deals", "conversion_rate"],
    "time_range": {"from": "2024-01-01", "to": "2024-01-31"},
    "aggregations": {
      "total_revenue": "sum",
      "total_deals": "count"
    }
  },
  "schedule_config": {
    "frequency": "weekly",
    "timezone": "America/New_York"
  },
  "delivery_method": "email",
  "delivery_config": {
    "recipients": ["manager@example.com"],
    "subject": "Weekly Sales Report",
    "format": "pdf"
  }
}
```

**Response:** 201 Created

### Run Report
Manually trigger a report execution.

**Endpoint:** `POST /analytics/reports/:reportId/run`

**Authentication:** Required

**Response:** 200 OK

### Get Report History
Get execution history for a report.

**Endpoint:** `GET /analytics/reports/:reportId/history`

**Authentication:** Required

**Response:** 200 OK

### Export Report
Export a report to PDF or CSV.

**Endpoint:** `POST /analytics/reports/:reportId/export`

**Authentication:** Required

**Request Body:**
```json
{
  "format": "pdf|csv|json"
}
```

**Response:** 200 OK

---

## Health Check

### System Health
Check system health and dependencies.

**Endpoint:** `GET /health`

**Authentication:** None

**Response:** 200 OK
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "database": "connected",
    "cache": "connected",
    "uptime": 3600.5,
    "timestamp": "2024-01-19T10:00:00Z"
  }
}
```

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "error": "Error message describing what went wrong"
}
```

### Common HTTP Status Codes

- `200 OK` - Request successful
- `201 Created` - Resource created successfully
- `400 Bad Request` - Invalid request parameters
- `401 Unauthorized` - Missing or invalid authentication
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

---

## Rate Limiting

The API has rate limiting in place:
- **Window**: 15 minutes
- **Max Requests**: 100 per window

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642622400
```
