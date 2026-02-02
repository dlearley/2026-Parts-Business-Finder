# Analytics Dashboard API Documentation

## Base URL

- Development: `http://localhost:3001/api/v1`
- Production: `https://api.analytics.example.com/api/v1`

## Authentication

All API endpoints (except `/health`) require JWT authentication.

### Headers

```
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

### Error Responses

```json
{
  "status": "error",
  "message": "Error message here"
}
```

HTTP Status Codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

---

## Dashboard Endpoints

### List Dashboards

Get all dashboards the authenticated user has access to.

**Endpoint**: `GET /dashboards`

**Response**:
```json
{
  "status": "success",
  "data": [
    {
      "id": "uuid",
      "name": "Executive Dashboard",
      "description": "High-level KPIs",
      "dashboard_type": "executive",
      "owner_id": "user-id",
      "config": {},
      "is_template": false,
      "created_at": "2024-01-15T10:30:00Z",
      "updated_at": "2024-01-15T10:30:00Z"
    }
  ],
  "count": 1
}
```

---

### Get Dashboard

Get a specific dashboard by ID.

**Endpoint**: `GET /dashboards/:id`

**Parameters**:
- `id` (path, required) - Dashboard UUID

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "uuid",
    "name": "Executive Dashboard",
    "description": "High-level KPIs",
    "dashboard_type": "executive",
    "owner_id": "user-id",
    "config": {
      "widgets": [
        {
          "id": "widget-1",
          "type": "kpi_card",
          "title": "Total Revenue",
          "metric": "total_revenue",
          "position": { "x": 0, "y": 0, "w": 3, "h": 2 }
        }
      ],
      "filters": {
        "date_range": "last_30_days"
      }
    },
    "is_template": false,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z"
  }
}
```

**Errors**:
- `404` - Dashboard not found or access denied

---

### Create Dashboard

Create a new dashboard.

**Endpoint**: `POST /dashboards`

**Request Body**:
```json
{
  "name": "My Dashboard",
  "description": "Optional description",
  "dashboard_type": "executive",
  "config": {
    "widgets": [],
    "filters": {}
  },
  "is_template": false
}
```

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "uuid",
    "name": "My Dashboard",
    ...
  }
}
```

**Validation**:
- `name` - Required, 1-255 characters
- `dashboard_type` - Required, one of: `executive`, `parts`, `search`, `funnel`, `vendor`, `financial`, `custom`
- `config` - Optional object
- `is_template` - Optional boolean

---

### Update Dashboard

Update an existing dashboard.

**Endpoint**: `PUT /dashboards/:id`

**Parameters**:
- `id` (path, required) - Dashboard UUID

**Request Body**:
```json
{
  "name": "Updated Name",
  "description": "Updated description",
  "config": {
    "widgets": [...],
    "filters": {...}
  }
}
```

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "uuid",
    "name": "Updated Name",
    ...
  }
}
```

**Errors**:
- `403` - Insufficient permissions (not owner or editor)
- `404` - Dashboard not found

---

### Delete Dashboard

Delete a dashboard.

**Endpoint**: `DELETE /dashboards/:id`

**Parameters**:
- `id` (path, required) - Dashboard UUID

**Response**:
```json
{
  "status": "success",
  "message": "Dashboard deleted successfully"
}
```

**Errors**:
- `403` - Insufficient permissions (not owner)
- `404` - Dashboard not found

---

### Share Dashboard

Share a dashboard with users or teams.

**Endpoint**: `POST /dashboards/:id/share`

**Parameters**:
- `id` (path, required) - Dashboard UUID

**Request Body**:
```json
{
  "shares": [
    {
      "shared_with_user_id": "user-123",
      "permission": "view"
    },
    {
      "shared_with_team_id": "team-456",
      "permission": "edit"
    }
  ]
}
```

**Permissions**:
- `view` - Read-only access
- `edit` - Can modify dashboard

**Response**:
```json
{
  "status": "success",
  "message": "Dashboard shared successfully"
}
```

**Note**: This endpoint replaces all existing shares. Pass an empty array to unshare.

---

### List Dashboard Shares

Get list of users/teams a dashboard is shared with.

**Endpoint**: `GET /dashboards/:id/shares`

**Parameters**:
- `id` (path, required) - Dashboard UUID

**Response**:
```json
{
  "status": "success",
  "data": [
    {
      "id": "share-uuid",
      "shared_with_user_id": "user-123",
      "shared_with_team_id": null,
      "permission": "view",
      "created_at": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

## Metrics Endpoints

### Get Metric Data

Retrieve time-series data for a specific metric.

**Endpoint**: `GET /metrics/:metric_key`

**Parameters**:
- `metric_key` (path, required) - Metric identifier

**Query Parameters**:
- `start_date` (optional) - ISO8601 date, default: 30 days ago
- `end_date` (optional) - ISO8601 date, default: today
- `granularity` (optional) - `hourly`, `daily`, `weekly`, `monthly`, default: `daily`
- `filters` (optional) - JSON object with filters

**Available Metrics**:
- `total_revenue` - Total revenue over time
- `total_orders` - Order count over time
- `average_order_value` - Average order value
- `active_customers` - Active customer count
- `search_volume` - Search volume over time
- `conversion_rate` - Search to order conversion rate

**Example Request**:
```
GET /metrics/total_revenue?start_date=2024-01-01&end_date=2024-01-31&granularity=daily
```

**Response**:
```json
{
  "status": "success",
  "data": {
    "metric_key": "total_revenue",
    "data": [
      {
        "date": "2024-01-01",
        "value": 15420.50
      },
      {
        "date": "2024-01-02",
        "value": 18320.75
      }
    ],
    "metadata": {
      "unit": "currency",
      "format": "USD",
      "trend": 12.5,
      "description": "Total revenue from all orders"
    }
  }
}
```

---

### Get Conversion Funnel

Get conversion funnel data showing drop-off rates.

**Endpoint**: `GET /metrics/conversions/funnel`

**Query Parameters**:
- `start_date` (optional) - ISO8601 date
- `end_date` (optional) - ISO8601 date
- `filters` (optional) - JSON object with filters

**Response**:
```json
{
  "status": "success",
  "data": {
    "steps": [
      {
        "step": "search",
        "count": 10000,
        "conversion_rate": 100
      },
      {
        "step": "browse",
        "count": 7500,
        "conversion_rate": 75
      },
      {
        "step": "cart",
        "count": 3000,
        "conversion_rate": 30
      },
      {
        "step": "order",
        "count": 500,
        "conversion_rate": 5
      }
    ],
    "total_conversion_rate": 5.0
  }
}
```

---

### Get Trending Parts

Get list of trending parts based on searches, views, or orders.

**Endpoint**: `GET /metrics/trending/parts`

**Query Parameters**:
- `limit` (optional) - Number of results, default: 10
- `timeframe` (optional) - `24h`, `7d`, `30d`, default: `7d`
- `metric` (optional) - `searches`, `views`, `orders`, default: `searches`

**Response**:
```json
{
  "status": "success",
  "data": {
    "parts": [
      {
        "part_id": "part-123",
        "name": "Brake Pad",
        "rank_yesterday": 5,
        "rank_today": 1,
        "change_pct": 80
      }
    ],
    "timeframe": "7d",
    "metric": "searches"
  }
}
```

---

### Get Vendor Performance

Get performance metrics for all vendors.

**Endpoint**: `GET /metrics/vendor/performance`

**Query Parameters**:
- `start_date` (optional) - ISO8601 date
- `end_date` (optional) - ISO8601 date
- `filters` (optional) - JSON object with filters

**Response**:
```json
{
  "status": "success",
  "data": {
    "vendors": [
      {
        "vendor_id": "vendor-123",
        "name": "Auto Parts Inc",
        "revenue": 125000,
        "order_count": 450,
        "avg_rating": 4.5,
        "availability_rate": 95.5,
        "lead_time_avg": 36,
        "defect_rate": 2.1,
        "score": 85.3
      }
    ]
  }
}
```

---

### Get Top Search Queries

Get most popular search queries.

**Endpoint**: `GET /metrics/search/top-queries`

**Query Parameters**:
- `limit` (optional) - Number of results, default: 20
- `timeframe` (optional) - `24h`, `7d`, `30d`, default: `7d`

**Response**:
```json
{
  "status": "success",
  "data": {
    "queries": [
      {
        "search_query": "brake pads",
        "total_searches": 1250,
        "conversions": 125,
        "conversion_rate": 10.0,
        "zero_results": 15
      }
    ],
    "timeframe": "7d"
  }
}
```

---

## Export Endpoints

### Export Dashboard

Export a dashboard as PDF, CSV, or Excel.

**Endpoint**: `POST /export/dashboard/:id`

**Parameters**:
- `id` (path, required) - Dashboard UUID

**Request Body**:
```json
{
  "format": "pdf",
  "widgets": ["widget-1", "widget-2"]
}
```

**Formats**:
- `pdf` - PDF document
- `csv` - CSV file
- `xlsx` - Excel workbook

**Response**:
```json
{
  "status": "success",
  "data": {
    "export_id": "export-uuid",
    "download_url": "/api/v1/export/download/export-uuid",
    "expires_at": "2024-01-16T10:30:00Z",
    "format": "pdf",
    "filename": "dashboard-executive-1234567890.pdf"
  }
}
```

---

### Download Export

Download an exported file.

**Endpoint**: `GET /export/download/:exportId`

**Parameters**:
- `exportId` (path, required) - Export UUID

**Response**: File download

**Headers**:
- `Content-Type`: Appropriate MIME type
- `Content-Disposition`: `attachment; filename="..."`

---

## Alert Endpoints

### List Alerts

Get all alerts for the authenticated user.

**Endpoint**: `GET /alerts`

**Response**:
```json
{
  "status": "success",
  "data": [
    {
      "id": "alert-uuid",
      "created_by_user_id": "user-id",
      "metric_key": "total_revenue",
      "condition": "<",
      "threshold": 10000,
      "notify_via": ["email", "slack"],
      "is_active": true,
      "last_triggered_at": "2024-01-15T10:30:00Z",
      "trigger_count": 5,
      "created_at": "2024-01-01T10:30:00Z",
      "updated_at": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

### Create Alert

Create a new KPI alert.

**Endpoint**: `POST /alerts`

**Request Body**:
```json
{
  "metric_key": "total_revenue",
  "condition": "<",
  "threshold": 10000,
  "notify_via": ["email", "slack"]
}
```

**Conditions**:
- `>` - Greater than
- `<` - Less than
- `>=` - Greater than or equal
- `<=` - Less than or equal
- `==` - Equal to

**Notification Methods**:
- `email` - Email notification
- `slack` - Slack message
- `in_app` - In-app notification

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "alert-uuid",
    ...
  }
}
```

---

### Update Alert

Update an existing alert.

**Endpoint**: `PUT /alerts/:id`

**Parameters**:
- `id` (path, required) - Alert UUID

**Request Body**:
```json
{
  "threshold": 15000,
  "notify_via": ["email"]
}
```

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "alert-uuid",
    ...
  }
}
```

---

### Delete Alert

Delete an alert.

**Endpoint**: `DELETE /alerts/:id`

**Parameters**:
- `id` (path, required) - Alert UUID

**Response**:
```json
{
  "status": "success",
  "message": "Alert deleted successfully"
}
```

---

### Toggle Alert

Toggle alert active/inactive status.

**Endpoint**: `POST /alerts/:id/toggle`

**Parameters**:
- `id` (path, required) - Alert UUID

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "alert-uuid",
    "is_active": false,
    ...
  }
}
```

---

## Report Endpoints

### List Scheduled Reports

Get all scheduled reports for the authenticated user.

**Endpoint**: `GET /reports/scheduled`

**Response**:
```json
{
  "status": "success",
  "data": [
    {
      "id": "report-uuid",
      "dashboard_id": "dashboard-uuid",
      "dashboard_name": "Executive Dashboard",
      "created_by_user_id": "user-id",
      "frequency": "weekly",
      "delivery_emails": ["user@example.com"],
      "delivery_slack_channels": ["#analytics"],
      "widget_ids": [],
      "is_active": true,
      "next_send_at": "2024-01-22T08:00:00Z",
      "last_sent_at": "2024-01-15T08:00:00Z",
      "created_at": "2024-01-01T10:30:00Z",
      "updated_at": "2024-01-15T10:30:00Z"
    }
  ]
}
```

---

### Schedule Report

Schedule a recurring report.

**Endpoint**: `POST /reports/schedule`

**Request Body**:
```json
{
  "dashboard_id": "dashboard-uuid",
  "frequency": "weekly",
  "delivery_emails": ["user@example.com"],
  "delivery_slack_channels": ["#analytics"],
  "widget_ids": []
}
```

**Frequencies**:
- `daily` - Every day at 8 AM
- `weekly` - Every Monday at 8 AM
- `monthly` - 1st of month at 8 AM

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "report-uuid",
    ...
  }
}
```

---

### Update Scheduled Report

Update a scheduled report.

**Endpoint**: `PUT /reports/scheduled/:id`

**Parameters**:
- `id` (path, required) - Report UUID

**Request Body**:
```json
{
  "frequency": "daily",
  "delivery_emails": ["new@example.com"]
}
```

**Response**:
```json
{
  "status": "success",
  "data": {
    "id": "report-uuid",
    ...
  }
}
```

---

### Delete Scheduled Report

Delete a scheduled report.

**Endpoint**: `DELETE /reports/scheduled/:id`

**Parameters**:
- `id` (path, required) - Report UUID

**Response**:
```json
{
  "status": "success",
  "message": "Scheduled report deleted successfully"
}
```

---

## Rate Limiting

API requests are rate limited to:
- **100 requests per minute** per user
- **1000 requests per hour** per user

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642248000
```

When rate limit exceeded:
```json
{
  "status": "error",
  "message": "Too many requests from this IP, please try again later."
}
```

---

## Pagination

List endpoints support pagination:

**Query Parameters**:
- `limit` - Number of results per page (default: 50, max: 100)
- `offset` - Number of results to skip (default: 0)

**Response**:
```json
{
  "status": "success",
  "data": [...],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 250
  }
}
```

---

## Caching

Responses are cached when possible:

**Cache Headers**:
```
Cache-Control: public, max-age=300
ETag: "abc123"
```

**Conditional Requests**:
```
If-None-Match: "abc123"
```

Response when cached:
```
304 Not Modified
```

---

## Support

For API questions or issues:
- Documentation: https://docs.analytics.example.com
- Support: support@analytics.example.com
- Status: https://status.analytics.example.com
