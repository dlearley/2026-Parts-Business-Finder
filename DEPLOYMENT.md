# Deployment Guide

## Prerequisites

- Node.js 18+ installed
- Elasticsearch 8.0+ cluster
- PostgreSQL 15+ database with logical replication enabled
- Redis 7+ for caching and job queue
- Docker and Docker Compose (for local development)

## Local Development

### 1. Start Services

```bash
# Start all services with Docker Compose
docker-compose up -d

# Wait for services to be healthy
docker-compose ps
```

### 2. Initialize Database

```bash
# Create database tables
psql -h localhost -U postgres -d parts_business_finder -f init-scripts/01-init-database.sql
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your configuration
```

### 4. Initialize Search Indexes

```bash
npm install
npm run migrate:indices
```

### 5. Start Service

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

## Production Deployment

### Infrastructure Requirements

#### Elasticsearch Cluster
- **Minimum 3 nodes** for high availability
- **Minimum specs**: 4GB RAM, 2 CPU cores per node
- **Storage**: SSD with 50GB+ per node
- **Network**: Low latency between nodes (<10ms)

#### PostgreSQL Database
- **Version**: 15+
- **Replication**: Logical replication enabled
- **Configuration**:
  ```ini
  wal_level = logical
  max_replication_slots = 10
  max_wal_senders = 10
  max_wal_size = 4GB
  ```

#### Redis Cache
- **Version**: 7+
- **Memory**: Minimum 2GB
- **Persistence**: AOF enabled
- **Cluster**: Sentinel for high availability

### Deployment Steps

#### 1. Environment Configuration

```bash
# Production environment variables
NODE_ENV=production
PORT=3000
LOG_LEVEL=info

# Elasticsearch
ELASTICSEARCH_NODE=https://your-es-cluster:9200
ELASTICSEARCH_USERNAME=elastic
ELASTICSEARCH_PASSWORD=strong-password-here
ELASTICSEARCH_MAX_RETRIES=5
ELASTICSEARCH_REQUEST_TIMEOUT=60000

# PostgreSQL
POSTGRES_HOST=your-postgres-host
POSTGRES_PORT=5432
POSTGRES_DATABASE=parts_business_finder
POSTGRES_USER=app_user
POSTGRES_PASSWORD=strong-password-here

# Redis
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=strong-password-here
REDIS_DB=0

# Search Configuration
SEARCH_DEFAULT_LIMIT=20
SEARCH_MAX_LIMIT=100
SEARCH_TIMEOUT=5000
SEARCH_CACHE_TTL=600
```

#### 2. Build Application

```bash
npm run build
```

#### 3. Initialize Elasticsearch Indexes

```bash
npm run migrate:indices
```

#### 4. Initial Data Load

```bash
# Reindex all existing data from PostgreSQL
npm run reindex
```

#### 5. Start Application

```bash
# Using PM2 (recommended for production)
npm install -g pm2
pm2 start dist/server.js --name search-service
pm2 save
pm2 startup

# Or using systemd
sudo systemctl start search-service
```

#### 6. Verify Deployment

```bash
# Health check
curl http://localhost:3000/health

# Test search
curl "http://localhost:3000/api/v1/search?q=test"
```

## Scaling

### Horizontal Scaling

```bash
# Start multiple instances
pm2 start dist/server.js --name search-service-1 --instances 4
```

### Vertical Scaling

- Increase Elasticsearch cluster nodes
- Add more Redis shards
- Scale PostgreSQL read replicas

## Monitoring

### Health Checks

```bash
# Service health
curl http://localhost:3000/health

# Elasticsearch cluster health
curl -u user:pass https://es-cluster:9200/_cluster/health

# Index stats
curl http://localhost:3000/api/v1/admin/index/health
```

### Metrics to Monitor

- Search latency (p50, p95, p99)
- Cache hit rate
- Queue length (indexing jobs)
- Elasticsearch cluster health
- CPU and memory usage
- Error rates

### Alerting Setup

Configure alerts for:
- Search latency > 500ms p95
- Cache hit rate < 60%
- Indexing queue > 1000 jobs
- Elasticsearch cluster status != green
- Error rate > 1%

## Backup and Recovery

### Elasticsearch Backup

```bash
# Create snapshot repository
curl -X PUT "es-cluster:9200/_snapshot/backup_repo" -H 'Content-Type: application/json' -d'
{
  "type": "s3",
  "settings": {
    "bucket": "backups"
  }
}'

# Create snapshot
curl -X PUT "es-cluster:9200/_snapshot/backup_repo/snapshot_1?wait_for_completion=true"
```

### PostgreSQL Backup

```bash
# Database dump
pg_dump -h host -U user -d database > backup.sql

# Restore
psql -h host -U user -d database < backup.sql
```

### Redis Backup

```bash
# RDB file backup
cp /var/lib/redis/dump.rdb /backup/dump.rdb

# AOF file backup
cp /var/lib/redis/appendonly.aof /backup/appendonly.aof
```

## Zero-Downtime Deployment

### Rolling Updates

```bash
# Pull latest code
git pull origin main

# Install dependencies
npm ci

# Build application
npm run build

# Reload PM2 (zero-downtime)
pm2 reload search-service

# Verify
curl http://localhost:3000/health
```

### Reindexing Strategy

```bash
# API endpoint to trigger reindex
curl -X POST http://localhost:3000/api/v1/admin/index/reindex/parts_catalog

# This creates a new index and switches aliases
# Zero downtime during the process
```

## Security

### Network Security
- Use VPC/private networks
- Restrict access to Elasticsearch, PostgreSQL, Redis
- Enable TLS/SSL for all connections

### Authentication
- Use strong passwords for all services
- Enable Elasticsearch security features
- Configure JWT tokens for API access
- Enable rate limiting

### Data Protection
- Encrypt data at rest
- Enable PostgreSQL encryption
- Use Redis AUTH
- Regular security updates

## Troubleshooting

### High Search Latency

1. Check Elasticsearch cluster health
2. Verify cache hit rate
3. Check slow queries log
4. Optimize index settings

### Index Out of Sync

1. Check CDC replication status
2. Review indexing queue
3. Reindex if necessary

### High Memory Usage

1. Check Elasticsearch heap size
2. Review index sizes
3. Adjust cache TTL
4. Scale horizontally

## Performance Tuning

### Elasticsearch

```json
{
  "index.refresh_interval": "30s",
  "index.number_of_shards": 3,
  "index.number_of_replicas": 1,
  "index.max_result_window": 10000
}
```

### Redis

```ini
maxmemory 2gb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000
```

### Application

- Adjust connection pool sizes
- Tune queue concurrency
- Optimize batch sizes
- Adjust cache TTL values
