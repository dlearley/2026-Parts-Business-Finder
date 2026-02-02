# Deployment Guide

## Prerequisites

- Docker and Docker Compose (recommended)
- OR: Node.js 18+, PostgreSQL 14+, ClickHouse 23+, Redis 7+
- Minimum 4GB RAM, 2 CPU cores
- 50GB disk space

## Quick Start with Docker

1. Clone the repository:
```bash
git clone <repository-url>
cd auto-parts-analytics
```

2. Create environment file:
```bash
cp apps/api/.env.example apps/api/.env
# Edit .env with your configuration
```

3. Start services:
```bash
docker-compose up -d
```

4. Initialize databases:
```bash
docker-compose exec postgres psql -U postgres -d analytics_dashboard -f /docker-entrypoint-initdb.d/schema.sql
docker-compose exec clickhouse clickhouse-client --query "CREATE DATABASE IF NOT EXISTS analytics"
docker-compose exec clickhouse clickhouse-client --database analytics < database/clickhouse-schema.sql
```

5. Access the application:
- Frontend: http://localhost:3000
- API: http://localhost:3001
- API Health: http://localhost:3001/health

## Manual Deployment

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup PostgreSQL

```bash
createdb analytics_dashboard
psql -d analytics_dashboard -f database/schema.sql
```

### 3. Setup ClickHouse

```bash
clickhouse-client --query "CREATE DATABASE IF NOT EXISTS analytics"
clickhouse-client --database analytics < database/clickhouse-schema.sql
```

### 4. Setup Redis

Redis should be running on default port 6379. No special configuration needed.

### 5. Configure Environment

```bash
cd apps/api
cp .env.example .env
# Edit .env with your database credentials
```

### 6. Build Applications

```bash
npm run build
```

### 7. Start Services

**Option A: Using PM2 (Recommended for production)**

```bash
# Install PM2
npm install -g pm2

# Start API
cd apps/api
pm2 start dist/index.js --name analytics-api

# Serve frontend (use Nginx in production)
cd apps/web
pm2 serve dist 3000 --name analytics-web --spa
```

**Option B: Using Node directly**

```bash
# Start API
cd apps/api
npm start &

# Serve frontend (use Nginx in production)
cd apps/web
npm run preview &
```

## Production Deployment

### Architecture

```
Internet
    │
    ▼
[Load Balancer / Nginx]
    │
    ├─► [API Server 1] ──┐
    ├─► [API Server 2] ──┤
    └─► [API Server N] ──┤
                         │
         ┌───────────────┴──────────┐
         │                          │
    [PostgreSQL]            [ClickHouse Cluster]
    (Primary + Replica)      (Distributed)
         │
    [Redis Cluster]
```

### 1. Nginx Configuration

Create `/etc/nginx/sites-available/analytics`:

```nginx
upstream api_backend {
    server localhost:3001;
    # Add more servers for load balancing
    # server localhost:3002;
    # server localhost:3003;
}

server {
    listen 80;
    server_name analytics.example.com;

    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name analytics.example.com;

    ssl_certificate /etc/ssl/certs/analytics.crt;
    ssl_certificate_key /etc/ssl/private/analytics.key;

    # Frontend
    location / {
        root /var/www/analytics/web/dist;
        try_files $uri $uri/ /index.html;
        expires 1h;
        add_header Cache-Control "public, immutable";
    }

    # API
    location /api {
        proxy_pass http://api_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 30s;
        proxy_send_timeout 30s;
        proxy_read_timeout 30s;
    }

    # Health check
    location /health {
        proxy_pass http://api_backend;
        access_log off;
    }

    # Static assets caching
    location ~* \.(jpg|jpeg|png|gif|ico|css|js|svg|woff|woff2|ttf|eot)$ {
        root /var/www/analytics/web/dist;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

Enable the site:
```bash
ln -s /etc/nginx/sites-available/analytics /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```

### 2. Database Setup

**PostgreSQL High Availability**:

```bash
# Primary server
postgresql.conf:
  wal_level = replica
  max_wal_senders = 3
  wal_keep_size = 1GB

# Replica server
recovery.conf:
  primary_conninfo = 'host=primary_ip port=5432 user=replicator password=xxx'
  standby_mode = on
```

**ClickHouse Cluster**:

```xml
<!-- /etc/clickhouse-server/config.d/cluster.xml -->
<yandex>
    <remote_servers>
        <analytics_cluster>
            <shard>
                <replica>
                    <host>clickhouse1.internal</host>
                    <port>9000</port>
                </replica>
                <replica>
                    <host>clickhouse2.internal</host>
                    <port>9000</port>
                </replica>
            </shard>
        </analytics_cluster>
    </remote_servers>
</yandex>
```

**Redis Sentinel**:

```bash
# sentinel.conf
sentinel monitor analytics-redis redis-master 6379 2
sentinel down-after-milliseconds analytics-redis 5000
sentinel failover-timeout analytics-redis 10000
sentinel parallel-syncs analytics-redis 1
```

### 3. Environment Variables

Production `.env`:

```bash
NODE_ENV=production
PORT=3001

# Use environment-specific endpoints
POSTGRES_HOST=postgres.internal
CLICKHOUSE_HOST=http://clickhouse.internal:8123
REDIS_HOST=redis.internal

# Strong secrets
JWT_SECRET=<generate-strong-secret>

# Enable caching
CACHE_QUERY_TTL=600
CACHE_METRICS_TTL=3600

# Production limits
QUERY_TIMEOUT=60000
MAX_EXPORT_ROWS=500000
```

### 4. Process Management

**PM2 Ecosystem File** (`ecosystem.config.js`):

```javascript
module.exports = {
  apps: [{
    name: 'analytics-api',
    script: './apps/api/dist/index.js',
    instances: 4,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    },
    error_file: './logs/api-error.log',
    out_file: './logs/api-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    max_memory_restart: '1G',
    watch: false,
    autorestart: true
  }]
};
```

Start with PM2:
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### 5. Monitoring Setup

**Install Prometheus exporters**:

```bash
# Node exporter for system metrics
wget https://github.com/prometheus/node_exporter/releases/download/v1.6.1/node_exporter-1.6.1.linux-amd64.tar.gz
tar xvfz node_exporter-*.tar.gz
cd node_exporter-*
./node_exporter &

# PostgreSQL exporter
docker run -d --name postgres-exporter \
  -e DATA_SOURCE_NAME="postgresql://user:password@postgres:5432/analytics_dashboard?sslmode=disable" \
  -p 9187:9187 \
  prometheuscommunity/postgres-exporter

# Redis exporter
docker run -d --name redis-exporter \
  -p 9121:9121 \
  oliver006/redis_exporter \
  --redis.addr=redis://redis:6379
```

**Prometheus configuration** (`prometheus.yml`):

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'analytics-api'
    static_configs:
      - targets: ['localhost:3001']
  
  - job_name: 'postgres'
    static_configs:
      - targets: ['localhost:9187']
  
  - job_name: 'redis'
    static_configs:
      - targets: ['localhost:9121']
  
  - job_name: 'node'
    static_configs:
      - targets: ['localhost:9100']
```

### 6. Logging

**Centralized logging with Elasticsearch**:

```bash
# Filebeat configuration
filebeat.inputs:
  - type: log
    enabled: true
    paths:
      - /var/log/analytics/api/*.log
    fields:
      service: analytics-api
      environment: production

output.elasticsearch:
  hosts: ["elasticsearch:9200"]
  index: "analytics-logs-%{+yyyy.MM.dd}"
```

### 7. Backup Configuration

**PostgreSQL automated backups**:

```bash
# /etc/cron.daily/postgres-backup
#!/bin/bash
BACKUP_DIR=/backups/postgres
DATE=$(date +%Y%m%d_%H%M%S)
pg_dump -U postgres analytics_dashboard | gzip > $BACKUP_DIR/analytics_$DATE.sql.gz
find $BACKUP_DIR -name "analytics_*.sql.gz" -mtime +30 -delete
```

**ClickHouse backups**:

```bash
# /etc/cron.daily/clickhouse-backup
#!/bin/bash
BACKUP_DIR=/backups/clickhouse
DATE=$(date +%Y%m%d_%H%M%S)
clickhouse-backup create $DATE
clickhouse-backup upload $DATE
clickhouse-backup delete local $DATE
```

## Scaling Strategies

### Horizontal Scaling (Add more servers)

1. Deploy multiple API instances behind load balancer
2. All API servers connect to same databases
3. Redis cluster for distributed caching
4. Session affinity not required (stateless)

### Vertical Scaling (Bigger servers)

**API Servers**:
- 4-8 CPU cores
- 8-16 GB RAM
- SSD storage

**ClickHouse**:
- 16-32 CPU cores
- 64-128 GB RAM
- NVMe SSD storage

**PostgreSQL**:
- 8-16 CPU cores
- 32-64 GB RAM
- SSD storage

### Database Scaling

**ClickHouse Sharding**:
```sql
CREATE TABLE events_distributed AS events
ENGINE = Distributed(analytics_cluster, default, events, rand());
```

**PostgreSQL Read Replicas**:
- Route read queries to replicas
- Write queries to primary
- Automatic failover with Patroni

## Health Checks

**API Health Check**:
```bash
curl http://localhost:3001/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "version": "1.0.0"
}
```

**Database Health Checks**:
```bash
# PostgreSQL
pg_isready -h localhost -p 5432

# ClickHouse
echo "SELECT 1" | clickhouse-client

# Redis
redis-cli ping
```

## Rollback Procedures

### Application Rollback

```bash
# PM2
pm2 list
pm2 delete analytics-api
pm2 start ecosystem.config.js  # Previous version

# Docker
docker-compose down
docker-compose up -d --force-recreate
```

### Database Rollback

```bash
# PostgreSQL
psql -d analytics_dashboard -f backup_YYYYMMDD.sql

# ClickHouse
clickhouse-backup restore BACKUP_NAME
```

## Security Checklist

- [ ] HTTPS enabled with valid certificate
- [ ] JWT secrets are strong and unique
- [ ] Database passwords are strong
- [ ] Firewall rules restrict database access
- [ ] Rate limiting enabled
- [ ] CORS configured correctly
- [ ] Audit logging enabled
- [ ] Regular security updates
- [ ] Backups tested and verified
- [ ] Monitoring and alerting configured

## Troubleshooting

### API won't start
1. Check logs: `pm2 logs analytics-api`
2. Verify database connections
3. Check environment variables
4. Ensure ports are not in use

### Slow queries
1. Check ClickHouse query log
2. Verify materialized views are refreshing
3. Check Redis cache hit rate
4. Review query execution plans

### High memory usage
1. Check for memory leaks with `pm2 monit`
2. Verify connection pool sizes
3. Check Redis memory usage
4. Review ClickHouse memory settings

### Database connection errors
1. Verify database is running
2. Check connection pool exhaustion
3. Review firewall rules
4. Verify credentials in .env

## Support

For deployment issues, contact DevOps team or refer to internal documentation.
