# Deployment Guide

This guide covers deploying the Analytics & Business Metrics System to production.

## Prerequisites

- Node.js 20 or higher
- PostgreSQL 15+ with TimescaleDB extension
- Redis 7+
- SSL certificate (for production)
- Domain name configured

## Environment Setup

1. Copy the example environment file:
```bash
cp .env.example .env
```

2. Update the following required variables in `.env`:

```env
# Server
NODE_ENV=production
PORT=3000
API_PREFIX=/api/v1

# Database
DATABASE_URL=postgresql://user:password@host:5432/dbname

# Redis
REDIS_URL=redis://host:6379

# JWT
JWT_SECRET=<strong-random-string-min-32-chars>

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Configure CRM integrations
CRM_ULTRA_API_KEY=your-api-key
# ... other CRM configs

# Logging
LOG_LEVEL=info
```

## Database Setup

### Option 1: Using Docker Compose (Development/Staging)

```bash
docker-compose up -d postgres redis
```

### Option 2: Manual PostgreSQL Setup

1. Install PostgreSQL 15+ with TimescaleDB:
```bash
# Ubuntu/Debian
apt-get install postgresql-15-postgis-3
apt-get install timescaledb-2-postgresql-15

# Enable TimescaleDB
echo "shared_preload_libraries = 'timescaledb'" | sudo tee -a /etc/postgresql/15/main/postgresql.conf
sudo systemctl restart postgresql
```

2. Create database:
```sql
CREATE DATABASE parts_finder_analytics;
\c parts_finder_analytics
CREATE EXTENSION IF NOT EXISTS timescaledb;
```

3. Run migrations:
```bash
npm run migrate
```

### Database Configuration

For production, configure PostgreSQL in `postgresql.conf`:

```conf
# Memory
shared_buffers = 4GB
effective_cache_size = 12GB
work_mem = 128MB
maintenance_work_mem = 1GB

# Connections
max_connections = 200

# WAL
wal_buffers = 16MB
checkpoint_completion_target = 0.9

# TimescaleDB
timescaledb.telemetry_level = 'basic'
```

## Application Deployment

### Option 1: Docker Deployment

1. Build the Docker image:
```bash
docker build -t parts-finder-analytics:latest .
```

2. Run the container:
```bash
docker run -d \
  --name analytics-app \
  -p 3000:3000 \
  --env-file .env \
  --link postgres:postgres \
  --link redis:redis \
  parts-finder-analytics:latest
```

### Option 2: PM2 Deployment

1. Install PM2 globally:
```bash
npm install -g pm2
```

2. Build the application:
```bash
npm run build
```

3. Start with PM2:
```bash
pm2 start dist/index.js --name "analytics-api"
pm2 save
pm2 startup
```

4. Monitor:
```bash
pm2 status
pm2 logs analytics-api
pm2 monit
```

### Option 3: Kubernetes Deployment

Create a deployment manifest:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: analytics-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: analytics-api
  template:
    metadata:
      labels:
        app: analytics-api
    spec:
      containers:
      - name: analytics-api
        image: parts-finder-analytics:latest
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: analytics-secrets
              key: database-url
        - name: REDIS_URL
          valueFrom:
            secretKeyRef:
              name: analytics-secrets
              key: redis-url
        resources:
          requests:
            memory: "512Mi"
            cpu: "250m"
          limits:
            memory: "1Gi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: analytics-api
spec:
  selector:
    app: analytics-api
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: LoadBalancer
```

Apply the manifest:
```bash
kubectl apply -f k8s/deployment.yaml
```

## Reverse Proxy Setup

### Nginx Configuration

```nginx
upstream analytics_backend {
    least_conn;
    server 127.0.0.1:3000 max_fails=3 fail_timeout=30s;
    server 127.0.0.1:3001 max_fails=3 fail_timeout=30s;
    server 127.0.0.1:3002 max_fails=3 fail_timeout=30s;
}

server {
    listen 80;
    server_name analytics.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name analytics.yourdomain.com;

    ssl_certificate /etc/ssl/certs/analytics.yourdomain.com.crt;
    ssl_certificate_key /etc/ssl/private/analytics.yourdomain.com.key;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    client_max_body_size 10M;

    location /health {
        access_log off;
        proxy_pass http://analytics_backend;
    }

    location /api/v1 {
        proxy_pass http://analytics_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

## Monitoring & Logging

### Application Monitoring

The application includes health checks at `/health`.

Set up monitoring to:
1. Check `/health` endpoint every 30 seconds
2. Alert on 5xx errors
3. Monitor database and Redis connection status
4. Track CPU, memory, and disk usage

### Log Aggregation

Logs are written to:
- `logs/combined.log` - All logs
- `logs/error.log` - Errors only

Use log aggregation tools:
- **ELK Stack** (Elasticsearch, Logstash, Kibana)
- **Splunk**
- **Datadog Logs**
- **CloudWatch Logs** (AWS)

Example log shipper configuration:
```bash
# Ship logs to remote server
rsync -avz logs/ user@log-server:/var/log/analytics/
```

### Metrics & Alerting

Set up alerts for:
- API response time > 1s
- Error rate > 5%
- Database connection pool exhaustion
- Redis connection failures
- Disk usage > 80%
- Memory usage > 90%

Recommended tools:
- **Prometheus + Grafana**
- **Datadog**
- **New Relic**
- **CloudWatch** (AWS)

## Scaling

### Horizontal Scaling

1. Load balance across multiple instances
2. Use sticky sessions if needed for WebSocket connections
3. Ensure all instances share the same database and Redis

### Database Scaling

- Read replicas for analytics queries
- Connection pooling (PgBouncer)
- Time-series data partitioning (TimescaleDB handles this)

### Redis Scaling

- Redis Sentinel for high availability
- Redis Cluster for horizontal scaling
- Separate Redis instances for caching and sessions

## Security

1. **TLS/SSL**: Always use HTTPS in production
2. **JWT Secret**: Use a strong, randomly generated secret (32+ characters)
3. **Database**: Restrict database access to application server IP only
4. **Redis**: Enable authentication and use firewall rules
5. **Environment Variables**: Never commit `.env` files to version control
6. **Rate Limiting**: Configure appropriate limits for your traffic
7. **CORS**: Restrict CORS to trusted domains only
8. **Input Validation**: All inputs are validated with Joi schemas

## Backup & Recovery

### Database Backup

Automate regular backups:

```bash
# Daily backup
0 2 * * * pg_dump -h localhost -U postgres parts_finder_analytics | gzip > /backups/analytics_$(date +\%Y\%m\%d).sql.gz

# Keep last 30 days
0 3 * * * find /backups/analytics_*.sql.gz -mtime +30 -delete
```

### Point-in-Time Recovery

TimescaleDB supports PITR:
```bash
# Enable WAL archiving in postgresql.conf
wal_level = replica
archive_mode = on
archive_command = 'cp %p /archive/%f'
```

### Redis Backup

```bash
# Manual backup
redis-cli BGSAVE

# Or use RDB snapshots (configured in redis.conf)
save 900 1
save 300 10
save 60 10000
```

## Performance Tuning

### Application

- Adjust batch size for event tracking (default: 100 events or 5 seconds)
- Tune metric cache TTL (default: 60 seconds)
- Configure dashboard refresh intervals (default: 300 seconds)

### Database

- Use connection pooling (default: 2-20 connections)
- Create indexes for frequently queried columns
- Use TimescaleDB retention policies to manage data growth

### Redis

- Configure max memory: `maxmemory 2gb`
- Set eviction policy: `maxmemory-policy allkeys-lru`

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check connection
psql -h localhost -U postgres -d parts_finder_analytics -c "SELECT 1"
```

### Redis Connection Issues

```bash
# Check Redis status
redis-cli ping

# Check Redis logs
sudo tail -f /var/log/redis/redis-server.log
```

### Application Issues

```bash
# Check application logs
pm2 logs analytics-api --lines 100

# Restart application
pm2 restart analytics-api

# Check database connections
psql -c "SELECT count(*) FROM pg_stat_activity WHERE datname = 'parts_finder_analytics';"
```

## Rollback Procedure

If deployment fails:

```bash
# PM2
pm2 revert analytics-api
pm2 restart analytics-api

# Docker
docker stop analytics-app
docker start analytics-app-previous

# Kubernetes
kubectl rollout undo deployment/analytics-api
```

## Maintenance Windows

Schedule maintenance for low-traffic periods:
1. Update health check endpoint to return maintenance mode
2. Stop accepting new requests
3. Wait for in-flight requests to complete
4. Deploy updates
5. Run migrations if needed
6. Start application
7. Verify health check
8. Disable maintenance mode

## Support

For production issues:
1. Check application logs in `logs/` directory
2. Review database and Redis connection status
3. Check system resources (CPU, memory, disk)
4. Review error rates and response times
5. Verify all environment variables are set correctly
