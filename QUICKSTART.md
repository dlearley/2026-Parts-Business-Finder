# Quick Start Guide

This guide will help you get the Analytics & Business Metrics System up and running in under 10 minutes.

## Prerequisites

Before starting, ensure you have installed:
- Docker and Docker Compose
- Node.js 20+ (if running locally)
- Git

## Option 1: Docker Compose (Recommended)

### 1. Clone the Repository

```bash
git clone <repository-url>
cd parts-finder-analytics
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` file with your settings. For development, the defaults work fine:
```env
NODE_ENV=development
PORT=3000
DB_HOST=postgres
DB_PORT=5432
DB_NAME=parts_finder_analytics
DB_USER=postgres
DB_PASSWORD=password
REDIS_URL=redis://redis:6379
JWT_SECRET=dev-secret-key-change-in-production
```

### 3. Start Services

```bash
docker-compose up -d
```

This will start:
- PostgreSQL with TimescaleDB (port 5432)
- Redis (port 6379)
- Analytics API (port 3000)

### 4. Run Database Migrations

The migrations will run automatically on first start, or you can run manually:

```bash
docker-compose exec app npm run migrate
```

### 5. Verify Installation

Check health status:
```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "database": "connected",
    "cache": "connected",
    "uptime": ...,
    "timestamp": "..."
  }
}
```

### 6. Access API

The API is now available at:
- **API Base URL**: http://localhost:3000/api/v1
- **Health Check**: http://localhost:3000/health

## Option 2: Local Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Database Services

```bash
docker-compose up -d postgres redis
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/parts_finder_analytics
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-dev-secret-key
```

### 4. Run Migrations

```bash
npm run migrate
```

### 5. Start Development Server

```bash
npm run dev
```

The server will start at http://localhost:3000 with hot-reload enabled.

## Quick API Examples

### Track an Event

```bash
curl -X POST http://localhost:3000/api/v1/analytics/track \
  -H "Content-Type: application/json" \
  -d '{
    "event_type": "page_view",
    "user_id": "user-123",
    "properties": {
      "page": "/products",
      "referrer": "https://google.com"
    }
  }'
```

### Record a Metric

```bash
curl -X POST http://localhost:3000/api/v1/analytics/metrics \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "metric_key": "total_revenue",
    "value": 1234.56,
    "dimensions": {
      "category": "brakes",
      "region": "north-america"
    }
  }'
```

### Get Metric Data

```bash
curl http://localhost:3000/api/v1/analytics/metrics/total_revenue?from=2024-01-01&to=2024-01-31 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Create a Dashboard

```bash
curl -X POST http://localhost:3000/api/v1/analytics/dashboards \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "My Dashboard",
    "template_type": "custom",
    "is_public": false,
    "refresh_interval_seconds": 300
  }'
```

## Using Dashboard Templates

The system includes pre-built dashboard templates:

### Executive Dashboard
```bash
curl http://localhost:3000/api/v1/analytics/dashboards/templates \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Clone a template:
```bash
curl -X POST http://localhost:3000/api/v1/analytics/dashboards/00000000-0000-0000-0000-000000000001/clone \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "My Executive Dashboard"
  }'
```

## Connecting CRM

### Connect CRM-Ultra

```bash
curl -X POST http://localhost:3000/api/v1/analytics/crm/connect \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "organization_id": "org-123",
    "crm_type": "crm_ultra",
    "name": "My CRM-Ultra",
    "config": {
      "apiKey": "your-api-key",
      "baseUrl": "https://api.crm-ultra.com/v1"
    },
    "sync_settings": {
      "auto_sync": true,
      "sync_interval_minutes": 60
    }
  }'
```

### Test Connection

```bash
curl -X POST http://localhost:3000/api/v1/analytics/crm/INTEGRATION_ID/test \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Trigger Sync

```bash
curl -X POST http://localhost:3000/api/v1/analytics/crm/INTEGRATION_ID/sync \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "sync_type": "manual"
  }'
```

## Creating a Funnel

### Define a Funnel

```bash
curl -X POST http://localhost:3000/api/v1/analytics/funnels \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "Lead to Deal Funnel",
    "description": "Track conversion from lead to deal",
    "steps": [
      {
        "step_index": 0,
        "step_name": "Lead Created",
        "event_type": "lead_created"
      },
      {
        "step_index": 1,
        "step_name": "Contacted",
        "event_type": "lead_contacted"
      },
      {
        "step_index": 2,
        "step_name": "Qualified",
        "event_type": "lead_qualified"
      },
      {
        "step_index": 3,
        "step_name": "Deal Won",
        "event_type": "deal_won"
      }
    ],
    "window_days": 30
  }'
```

### Analyze Funnel

```bash
curl http://localhost:3000/api/v1/analytics/funnels/FUNNEL_ID/analyze \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Setting Up Alerts

### Create Alert Rule

```bash
curl -X POST http://localhost:3000/api/v1/analytics/alerts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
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
        "config": {
          "recipients": ["admin@example.com"]
        }
      }
    ]
  }'
```

## Common Tasks

### View Logs

```bash
# Docker Compose logs
docker-compose logs -f app

# Application logs
tail -f logs/combined.log

# Error logs
tail -f logs/error.log
```

### Stop Services

```bash
docker-compose down
```

### Restart Services

```bash
docker-compose restart app
```

### Run Tests

```bash
npm test
```

### Build for Production

```bash
npm run build
npm start
```

## Troubleshooting

### Database Connection Failed

```bash
# Check PostgreSQL status
docker-compose ps postgres

# View PostgreSQL logs
docker-compose logs postgres

# Restart database
docker-compose restart postgres
```

### Redis Connection Failed

```bash
# Check Redis status
docker-compose ps redis

# View Redis logs
docker-compose logs redis

# Restart Redis
docker-compose restart redis
```

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or use a different port in .env
PORT=3001 npm run dev
```

### Migration Failed

```bash
# Manually run migrations
docker-compose exec app npm run migrate

# Check database connection
docker-compose exec app npm run migrate -- --help
```

## Next Steps

1. **Explore the API**: Check out [API.md](./docs/API.md) for complete API documentation
2. **Understand the Architecture**: Read [ARCHITECTURE.md](./docs/ARCHITECTURE.md)
3. **Deploy to Production**: Follow [DEPLOYMENT.md](./docs/DEPLOYMENT.md)
4. **Review Implementation**: See [IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md)

## Useful Commands

```bash
# Build TypeScript
npm run build

# Run in development mode
npm run dev

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Lint code
npm run lint

# Format code
npm run format

# Run database migrations
npm run migrate

# Docker Compose - Start all services
docker-compose up -d

# Docker Compose - Stop all services
docker-compose down

# Docker Compose - View logs
docker-compose logs -f

# Docker Compose - Rebuild and start
docker-compose up -d --build

# Health check
curl http://localhost:3000/health
```

## Getting Help

- Check the logs in `logs/` directory
- Review the documentation in `docs/`
- Open an issue in the repository

## Environment Variables Reference

| Variable | Default | Description |
|----------|---------|-------------|
| NODE_ENV | development | Environment (development, production) |
| PORT | 3000 | Server port |
| DB_HOST | localhost | Database host |
| DB_PORT | 5432 | Database port |
| DB_NAME | parts_finder_analytics | Database name |
| DB_USER | postgres | Database user |
| DB_PASSWORD | password | Database password |
| REDIS_URL | redis://localhost:6379 | Redis connection URL |
| JWT_SECRET | (required) | JWT signing secret |
| LOG_LEVEL | info | Logging level (debug, info, warn, error) |

## Default Credentials

- **PostgreSQL**: postgres / password
- **Redis**: (no password by default)

⚠️ **Important**: Change these default credentials in production!

## License

MIT License - see LICENSE file for details
