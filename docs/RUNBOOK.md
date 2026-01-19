# API Gateway Operational Runbook

## Table of Contents

1. [Service Overview](#service-overview)
2. [Common Operations](#common-operations)
3. [Troubleshooting](#troubleshooting)
4. [Incident Response](#incident-response)
5. [Maintenance Procedures](#maintenance-procedures)

## Service Overview

### Architecture Components

- **API Gateway**: Fastify-based Node.js application
- **PostgreSQL**: Primary database for API keys, logs, and metadata
- **Redis**: Rate limiting and caching layer
- **Prometheus**: Metrics collection
- **Grafana**: Metrics visualization

### Service Dependencies

- PostgreSQL (critical)
- Redis (important - graceful degradation if unavailable)
- Prometheus (monitoring only)

### Health Check Endpoints

- `GET /healthz` - Liveness probe
- `GET /readyz` - Readiness probe (checks dependencies)
- `GET /metrics` - Prometheus metrics

## Common Operations

### Starting Services

```bash
# Start all services
docker-compose up -d

# Start specific service
docker-compose up -d api-gateway

# View logs
docker-compose logs -f api-gateway
```

### Stopping Services

```bash
# Stop all services
docker-compose down

# Stop specific service
docker-compose stop api-gateway

# Stop and remove volumes
docker-compose down -v
```

### Checking Service Status

```bash
# Check all services
docker-compose ps

# Check health
curl http://localhost:3000/healthz
curl http://localhost:3000/readyz

# Check metrics
curl http://localhost:3000/metrics
```

### Database Operations

```bash
# Connect to database
docker-compose exec postgres psql -U postgres -d pbf_gateway

# Run migrations
npm run migrate

# Backup database
docker-compose exec postgres pg_dump -U postgres pbf_gateway > backup.sql

# Restore database
docker-compose exec -T postgres psql -U postgres pbf_gateway < backup.sql
```

### Redis Operations

```bash
# Connect to Redis
docker-compose exec redis redis-cli

# Check Redis info
docker-compose exec redis redis-cli INFO

# Flush all rate limit data (CAUTION!)
docker-compose exec redis redis-cli FLUSHALL
```

### Generate API Keys

```bash
# Interactive CLI
npm run generate-api-key

# Or via API
curl -X POST http://localhost:3000/api-keys \
  -H "X-API-Key: <admin-key>" \
  -H "Content-Type: application/json" \
  -d '{"name": "New Key", "tier": "free", "environment": "live"}'
```

## Troubleshooting

### API Gateway Not Starting

**Symptoms**: Service fails to start or crashes immediately

**Diagnosis**:
```bash
# Check logs
docker-compose logs api-gateway

# Check if port is in use
lsof -i :3000

# Check environment variables
docker-compose exec api-gateway env
```

**Solutions**:
1. Verify DATABASE_URL is correct
2. Ensure PostgreSQL is running
3. Check Redis connectivity
4. Verify all required environment variables are set

### High Response Times

**Symptoms**: p95 latency > 1 second

**Diagnosis**:
```bash
# Check Prometheus metrics
curl http://localhost:3000/metrics | grep http_request_duration

# Check database connections
docker-compose exec postgres psql -U postgres -c "SELECT count(*) FROM pg_stat_activity;"

# Check Redis latency
docker-compose exec redis redis-cli --latency
```

**Solutions**:
1. Check database query performance
2. Verify Redis is not overloaded
3. Check if rate limiting is causing slowdowns
4. Review API request logs for slow endpoints

### Rate Limiting Not Working

**Symptoms**: Clients not being rate limited

**Diagnosis**:
```bash
# Check Redis connectivity
docker-compose exec redis redis-cli PING

# Check rate limit keys in Redis
docker-compose exec redis redis-cli KEYS "ratelimit:*"

# Check environment variable
echo $RATE_LIMIT_ENABLED
```

**Solutions**:
1. Verify Redis is running and accessible
2. Check `RATE_LIMIT_ENABLED=true` in environment
3. Review rate limit configuration in config.js
4. Check logs for rate limit errors

### Authentication Failures

**Symptoms**: API key validation failing

**Diagnosis**:
```bash
# Check API key in database
docker-compose exec postgres psql -U postgres pbf_gateway -c \
  "SELECT key_id, is_active, expires_at, revoked_at FROM api_keys WHERE key_id = '<key-id>';"

# Check request logs
docker-compose exec postgres psql -U postgres pbf_gateway -c \
  "SELECT * FROM api_request_logs WHERE response_status = 401 ORDER BY created_at DESC LIMIT 10;"
```

**Solutions**:
1. Verify API key is not revoked
2. Check expiration date
3. Verify key format (pbf_live_ or pbf_test_)
4. Check database connectivity

### Database Connection Issues

**Symptoms**: Cannot connect to PostgreSQL

**Diagnosis**:
```bash
# Check PostgreSQL status
docker-compose ps postgres

# Check logs
docker-compose logs postgres

# Test connection
docker-compose exec postgres pg_isready -U postgres
```

**Solutions**:
1. Restart PostgreSQL: `docker-compose restart postgres`
2. Check DATABASE_URL format
3. Verify network connectivity
4. Check database disk space

### Redis Connection Issues

**Symptoms**: Rate limiting not working, high latency

**Diagnosis**:
```bash
# Check Redis status
docker-compose ps redis

# Check logs
docker-compose logs redis

# Test connection
docker-compose exec redis redis-cli PING
```

**Solutions**:
1. Restart Redis: `docker-compose restart redis`
2. Check REDIS_HOST and REDIS_PORT
3. Verify Redis memory usage
4. Check network connectivity

## Incident Response

### High Error Rate (> 5%)

1. **Check Grafana dashboard** for error trends
2. **Query error logs**:
   ```sql
   SELECT error_code, COUNT(*) as count
   FROM api_request_logs
   WHERE response_status >= 400
     AND created_at > NOW() - INTERVAL '1 hour'
   GROUP BY error_code
   ORDER BY count DESC;
   ```
3. **Identify failing endpoint**
4. **Check service health**: `/readyz`
5. **Review recent deployments**
6. **Rollback if necessary**

### Rate Limit Attack

1. **Identify attacking IP**:
   ```sql
   SELECT ip_address, COUNT(*) as requests
   FROM rate_limit_violations
   WHERE created_at > NOW() - INTERVAL '1 hour'
   GROUP BY ip_address
   ORDER BY requests DESC
   LIMIT 10;
   ```
2. **Block IP at firewall level**
3. **Revoke compromised API keys**:
   ```bash
   curl -X DELETE http://localhost:3000/api-keys/<key-id> \
     -H "X-API-Key: <admin-key>" \
     -d '{"reason": "Abuse detected"}'
   ```
4. **Review quota settings**

### Database Out of Space

1. **Check disk usage**:
   ```bash
   docker-compose exec postgres df -h
   ```
2. **Clean old logs**:
   ```sql
   DELETE FROM api_request_logs WHERE created_at < NOW() - INTERVAL '30 days';
   ```
3. **Vacuum database**:
   ```sql
   VACUUM FULL api_request_logs;
   ```
4. **Increase storage if needed**

## Maintenance Procedures

### Rotating JWT Secret

1. **Update JWT_SECRET in environment**
2. **Restart API gateway**
3. **All existing tokens will be invalidated**
4. **Notify users to re-authenticate**

### Database Maintenance

```sql
-- Analyze tables for query optimization
ANALYZE;

-- Vacuum to reclaim space
VACUUM VERBOSE;

-- Reindex for performance
REINDEX DATABASE pbf_gateway;
```

### Cleaning Old Data

```sql
-- Clean request logs older than 30 days
DELETE FROM api_request_logs WHERE created_at < NOW() - INTERVAL '30 days';

-- Clean expired JWT tokens
DELETE FROM jwt_tokens WHERE expires_at < NOW();

-- Clean old rate limit violations
DELETE FROM rate_limit_violations WHERE created_at < NOW() - INTERVAL '7 days';
```

### Updating API Gateway

```bash
# Pull latest code
git pull origin main

# Install dependencies
npm install

# Run migrations
npm run migrate

# Restart service
docker-compose restart api-gateway
```

### Backup and Restore

**Backup**:
```bash
# Database backup
docker-compose exec postgres pg_dump -U postgres pbf_gateway > backup_$(date +%Y%m%d).sql

# Redis backup (if persistence enabled)
docker-compose exec redis redis-cli SAVE
```

**Restore**:
```bash
# Restore database
docker-compose exec -T postgres psql -U postgres pbf_gateway < backup_20240119.sql
```

## Monitoring Alerts

### Alert Thresholds

- **Error Rate**: > 5% for 5 minutes
- **Response Time**: p95 > 1 second for 5 minutes
- **Rate Limit Violations**: > 100/minute
- **Database Connections**: > 80% of pool
- **Redis Memory**: > 90% used
- **API Gateway Memory**: > 1GB
- **API Gateway CPU**: > 80% for 5 minutes

### Alert Response

1. **Acknowledge alert**
2. **Check Grafana dashboard**
3. **Review relevant logs**
4. **Follow troubleshooting guide**
5. **Escalate if unresolved in 15 minutes**
6. **Document resolution**

## Emergency Contacts

- **On-Call Engineer**: [contact info]
- **Database Admin**: [contact info]
- **Security Team**: [contact info]
- **Escalation**: [contact info]
