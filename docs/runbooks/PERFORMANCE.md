# Performance Troubleshooting Runbook

## Symptoms

- High response times (P95 > 500ms)
- Request timeouts
- Slow page loads

## Investigation Checklist

### 1. Identify Bottleneck

**Application Metrics:**
- CPU utilization (CloudWatch)
- Memory utilization (CloudWatch)
- Request rate (ALB metrics)
- Response times (ALB/APM)

**Database Metrics:**
- Connection count
- CPU usage
- Slow queries

**Cache Metrics:**
- Cache hit rate
- Memory usage
- Connection errors

### 2. CPU-Bound Issues

**Symptoms:** CPU > 75%

**Actions:**
- Scale horizontally (more ECS tasks)
- Profile application code for CPU-intensive operations
- Optimize algorithms

```bash
# Manual scale up
aws ecs update-service --cluster <cluster> --service <service> --desired-count <n>
```

### 3. Memory-Bound Issues

**Symptoms:** Memory > 80%, OOM errors

**Actions:**
- Check for memory leaks
- Increase task memory
- Review object caching strategy

### 4. Database Performance

**Symptoms:** High DB CPU, slow queries

**Actions:**

```bash
# Identify slow queries
psql $DATABASE_URL -c "
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;"

# Check missing indexes
# Add indexes as appropriate
```

### 5. Cache Performance

**Symptoms:** Low cache hit rate, cache misses

**Actions:**
- Review cache keys and TTL
- Increase Redis memory if evictions occurring
- Warm cache after deployment

### 6. Network Latency

- Check ALB target response times
- Verify no cross-region calls
- Check DNS resolution times

## Load Testing

Before major releases:

```bash
# Run load test (using k6, Locust, or Artillery)
# Example with k6:
k6 run --vus 100 --duration 5m load-test.js
```

## Optimization Strategies

1. **Query optimization:** Add indexes, optimize N+1 queries
2. **Caching:** Cache frequent reads, warm cache
3. **CDN:** Serve static assets via CDN
4. **Connection pooling:** Tune DB connection pool size
5. **Horizontal scaling:** Add more ECS tasks

## Related

- [Database Maintenance](DATABASE_MAINTENANCE.md)
- [Scaling Runbook](SCALING.md)
