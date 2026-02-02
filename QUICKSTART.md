# Quick Start Guide

Get the Analytics Dashboard up and running in 5 minutes!

## Prerequisites

You need:
- Docker & Docker Compose
- OR: Node.js 18+, PostgreSQL 14+, ClickHouse 23+, Redis 7+

## Option 1: Docker (Recommended)

### 1. Clone and Setup

```bash
git clone <repository-url>
cd auto-parts-analytics
cp apps/api/.env.example apps/api/.env
```

### 2. Start Services

```bash
docker-compose up -d
```

This starts:
- PostgreSQL (port 5432)
- ClickHouse (port 8123)
- Redis (port 6379)
- API (port 3001)
- Web (port 3000)

### 3. Initialize Databases

```bash
# PostgreSQL schema
docker-compose exec postgres psql -U postgres -d analytics_dashboard -f /docker-entrypoint-initdb.d/schema.sql

# Seed demo data
docker-compose exec postgres psql -U postgres -d analytics_dashboard < scripts/seed-demo-data.sql
```

### 4. Access the Application

Open your browser to http://localhost:3000

**Demo User**: Use `demo-user` as user ID (JWT not required for demo)

### 5. Health Check

```bash
curl http://localhost:3001/health
```

Should return:
```json
{"status":"healthy","timestamp":"...","version":"1.0.0"}
```

## Option 2: Manual Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd auto-parts-analytics
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Databases

**PostgreSQL**:
```bash
createdb analytics_dashboard
psql -d analytics_dashboard -f database/schema.sql
psql -d analytics_dashboard -f scripts/seed-demo-data.sql
```

**ClickHouse**:
```bash
clickhouse-client --query "CREATE DATABASE IF NOT EXISTS analytics"
clickhouse-client --database analytics < database/clickhouse-schema.sql
```

**Redis**: Should be running on default port 6379

### 4. Configure Environment

```bash
cd apps/api
cp .env.example .env
# Edit .env with your database credentials
```

### 5. Start Development Servers

```bash
# From project root
npm run dev
```

This starts:
- API: http://localhost:3001
- Web: http://localhost:3000

## Quick Tour

### 1. View Dashboards

Navigate to http://localhost:3000/dashboards

You should see 6 pre-built dashboards:
- Executive Dashboard
- Parts Performance
- Search & Discovery
- Customer Behavior
- Vendor Intelligence
- Revenue & Finance

### 2. View Executive Dashboard

Click on "Executive Dashboard" to see:
- Total Revenue KPI
- Total Orders KPI
- Average Order Value KPI
- Active Customers KPI
- Revenue trend chart
- Orders trend chart

### 3. Test API Endpoints

```bash
# List dashboards
curl http://localhost:3001/api/v1/dashboards

# Get metrics
curl "http://localhost:3001/api/v1/metrics/total_revenue?start_date=2024-01-01&end_date=2024-01-31"
```

## Common Commands

```bash
# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Restart services
docker-compose restart

# View API logs
docker-compose logs -f api

# View web logs
docker-compose logs -f web
```

## Useful Make Commands

```bash
make help              # Show all commands
make dev               # Start development
make test              # Run tests
make docker-up         # Start Docker services
make docker-down       # Stop Docker services
make db-setup          # Setup PostgreSQL
make db-seed           # Seed demo data
make health-check      # Check all services
```

## Troubleshooting

### Issue: Port Already in Use

**Solution**: Stop services using the ports or change ports in docker-compose.yml

```bash
# Check what's using port 3000
lsof -i :3000

# Kill process
kill -9 <PID>
```

### Issue: Database Connection Failed

**Solution**: Verify databases are running

```bash
# Check PostgreSQL
docker-compose ps postgres

# Check ClickHouse
docker-compose ps clickhouse

# Check Redis
docker-compose ps redis
```

### Issue: Cannot Access Dashboard

**Solution**: Ensure all services are healthy

```bash
make health-check
```

### Issue: No Data in Dashboard

**Solution**: Seed demo data

```bash
docker-compose exec postgres psql -U postgres -d analytics_dashboard < scripts/seed-demo-data.sql
```

## Next Steps

### Explore Documentation
- [README.md](README.md) - Full setup guide
- [API.md](API.md) - API reference
- [ARCHITECTURE.md](ARCHITECTURE.md) - System architecture

### Try These Features
1. Create a new dashboard
2. Share a dashboard with team
3. Export a dashboard as PDF
4. Set up a KPI alert
5. Schedule a daily report

### Customize
1. Add your own widgets
2. Connect real data sources
3. Customize dashboard layouts
4. Add custom metrics

### Deploy to Production
See [DEPLOYMENT.md](DEPLOYMENT.md) for production deployment guide.

## Demo Data

The seeded demo data includes:
- 6 pre-built dashboards
- 3 sample alerts
- 3 scheduled reports
- Sample audit logs

To reset demo data:
```bash
make db-reset
```

## Support

- **Issues**: Create a GitHub issue
- **Questions**: dev-team@autoparts.com
- **Slack**: #analytics-dashboard

## Quick Reference

### URLs
- Frontend: http://localhost:3000
- API: http://localhost:3001
- API Health: http://localhost:3001/health
- API Docs: See [API.md](API.md)

### Default Ports
- PostgreSQL: 5432
- ClickHouse: 8123, 9000
- Redis: 6379
- API: 3001
- Web: 3000

### Database Credentials (Default)
- PostgreSQL: `postgres` / `postgres`
- ClickHouse: `default` / (no password)
- Redis: (no password)

**Note**: Change these in production!

---

🎉 **You're ready to go!**

Explore the dashboards, try the API, and start building amazing analytics!
