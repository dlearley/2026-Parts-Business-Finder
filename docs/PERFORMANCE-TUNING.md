# Performance Tuning Guide

## Overview

This guide covers performance optimization strategies for achieving sub-second response times and supporting 10,000+ concurrent users on the Parts Finder 2026 platform.

## Performance Targets

| Metric | Target | Warning | Critical |
|--------|--------|---------|----------|
| Response Time (p50) | < 100ms | > 200ms | > 500ms |
| Response Time (p95) | < 500ms | > 1000ms | > 2000ms |
| Response Time (p99) | < 2000ms | > 3000ms | > 5000ms |
| Throughput | > 100,000 req/s | < 50,000 | < 10,000 |
| Error Rate | < 0.1% | > 0.5% | > 1% |
| CPU Utilization | 50-70% | > 80% | > 90% |
| Memory Utilization | 60-80% | > 85% | > 95% |
| Database Query (p95) | < 50ms | > 100ms | > 500ms |
| Cache Hit Rate | > 85% | < 80% | < 70% |

## Application Performance

### Node.js Optimization

**1. Event Loop Monitoring**

```typescript
import { performance } from 'perf_hooks';

// Monitor event loop lag
const startTime = process.hrtime.bigint();
setInterval(() => {
  const endTime = process.hrtime.bigint();
  const lag = Number(endTime - startTime) / 1e6; // Convert to ms
  
  if (lag > 100) {
    console.warn(`Event loop lag: ${lag}ms`);
    metrics.gauge('event_loop_lag_ms', lag);
  }
}, 1000);
```

**2. Memory Management**

```bash
# Increase heap size for production
node --max-old-space-size=4096 dist/index.js

# Enable heap snapshots for debugging
node --heap-prof dist/index.js
```

**3. Cluster Mode**

```typescript
import cluster from 'cluster';
import os from 'os';

if (cluster.isPrimary) {
  const numCPUs = os.cpus().length;
  console.log(`Starting ${numCPUs} workers...`);
  
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }
  
  cluster.on('exit', (worker) => {
    console.log(`Worker ${worker.process.pid} died, restarting...`);
    cluster.fork();
  });
} else {
  // Worker process
  startServer();
}
```

### Database Optimization

**1. Connection Pooling**

```typescript
const pool = new Pool({
  min: 10,                      // Minimum connections
  max: 100,                     // Maximum connections
  idleTimeoutMillis: 30000,     // Close idle connections after 30s
  connectionTimeoutMillis: 5000, // Fail if can't connect in 5s
  maxWaitingClients: 100        // Queue up to 100 clients
});
```

**2. Query Optimization**

```typescript
// Use prepared statements
const getUserStmt = await db.prepare(
  'SELECT * FROM users WHERE id = $1'
);
const user = await getUserStmt.get(userId);

// Batch queries
const userIds = [1, 2, 3, 4, 5];
const users = await db.query(
  'SELECT * FROM users WHERE id = ANY($1)',
  [userIds]
);

// Use indexes
await db.query(`
  CREATE INDEX CONCURRENTLY idx_leads_created_at 
  ON leads(created_at DESC)
`);

// Analyze query performance
const result = await db.query(`
  EXPLAIN ANALYZE
  SELECT * FROM leads 
  WHERE status = 'active' 
  ORDER BY created_at DESC 
  LIMIT 100
`);
```

**3. Read Replicas**

```typescript
class DatabaseRouter {
  async query(sql: string, params: any[]) {
    // Write queries go to primary
    if (this.isWriteQuery(sql)) {
      return this.primaryDb.query(sql, params);
    }
    
    // Read queries go to replicas (round-robin)
    const replica = this.selectReplica();
    return replica.query(sql, params);
  }
  
  private selectReplica() {
    // Round-robin selection
    const replica = this.replicas[this.currentReplica];
    this.currentReplica = (this.currentReplica + 1) % this.replicas.length;
    return replica;
  }
}
```

**4. Query Result Caching**

```typescript
async function getCachedQuery<T>(
  key: string,
  query: () => Promise<T>,
  ttl: number = 300
): Promise<T> {
  // Try cache first
  const cached = await cache.get<T>(key);
  if (cached) {
    return cached;
  }
  
  // Execute query
  const result = await query();
  
  // Cache result
  await cache.set(key, result, ttl);
  
  return result;
}

// Usage
const leads = await getCachedQuery(
  'leads:recent:100',
  () => db.query('SELECT * FROM leads ORDER BY created_at DESC LIMIT 100'),
  600 // Cache for 10 minutes
);
```

### API Response Optimization

**1. Compression**

```typescript
import compression from 'compression';

app.use(compression({
  level: 6,              // Compression level (0-9)
  threshold: 1024,       // Only compress responses > 1KB
  filter: (req, res) => {
    // Don't compress already-compressed content
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  }
}));
```

**2. Response Streaming**

```typescript
// Stream large responses
app.get('/api/reports/large', async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.write('[');
  
  const stream = db.streamQuery('SELECT * FROM large_table');
  let first = true;
  
  for await (const row of stream) {
    if (!first) res.write(',');
    res.write(JSON.stringify(row));
    first = false;
  }
  
  res.write(']');
  res.end();
});
```

**3. Pagination**

```typescript
// Cursor-based pagination (efficient)
interface PaginationParams {
  cursor?: string;
  limit: number;
}

async function getLeads({ cursor, limit = 100 }: PaginationParams) {
  const query = cursor
    ? 'SELECT * FROM leads WHERE id > $1 ORDER BY id LIMIT $2'
    : 'SELECT * FROM leads ORDER BY id LIMIT $1';
  
  const params = cursor ? [cursor, limit] : [limit];
  const leads = await db.query(query, params);
  
  return {
    data: leads,
    cursor: leads.length > 0 ? leads[leads.length - 1].id : null,
    hasMore: leads.length === limit
  };
}
```

**4. Field Selection**

```typescript
// Only return requested fields
app.get('/api/leads', async (req, res) => {
  const fields = req.query.fields?.split(',') || ['*'];
  const selectedFields = fields.join(', ');
  
  const leads = await db.query(
    `SELECT ${selectedFields} FROM leads ORDER BY created_at DESC LIMIT 100`
  );
  
  res.json(leads);
});
```

### Async Processing

**1. Background Jobs**

```typescript
// Move slow operations to background
app.post('/api/reports/generate', async (req, res) => {
  // Queue the job
  const job = await queue.add('generate-report', {
    reportType: req.body.type,
    userId: req.user.id,
    params: req.body.params
  });
  
  // Return immediately
  res.json({
    jobId: job.id,
    status: 'queued',
    statusUrl: `/api/jobs/${job.id}`
  });
});

// Status endpoint
app.get('/api/jobs/:id', async (req, res) => {
  const job = await queue.getJob(req.params.id);
  res.json({
    status: await job.getState(),
    progress: job.progress,
    result: await job.finished()
  });
});
```

**2. Parallel Execution**

```typescript
// Execute independent operations in parallel
async function getLeadDetails(leadId: string) {
  const [lead, activities, notes, deals] = await Promise.all([
    db.leads.findById(leadId),
    db.activities.findByLead(leadId),
    db.notes.findByLead(leadId),
    db.deals.findByLead(leadId)
  ]);
  
  return { lead, activities, notes, deals };
}
```

## Network Optimization

### HTTP/2

```typescript
import http2 from 'http2';
import fs from 'fs';

const server = http2.createSecureServer({
  key: fs.readFileSync('server-key.pem'),
  cert: fs.readFileSync('server-cert.pem')
});

// HTTP/2 benefits:
// - Multiplexing (multiple requests over single connection)
// - Server push
// - Header compression
```

### Keep-Alive

```typescript
app.use((req, res, next) => {
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Keep-Alive', 'timeout=60');
  next();
});
```

### CDN Configuration

```
# Cache static assets aggressively
/static/* → Cache-Control: public, max-age=31536000, immutable

# Cache API responses with short TTL
/api/public/* → Cache-Control: public, max-age=300

# Don't cache user-specific data
/api/user/* → Cache-Control: private, no-cache
```

## Profiling and Monitoring

### Application Profiling

**1. CPU Profiling**

```bash
# Generate CPU profile
node --prof dist/index.js

# Process profile data
node --prof-process isolate-*.log > profile.txt
```

**2. Memory Profiling**

```typescript
import v8 from 'v8';
import fs from 'fs';

// Take heap snapshot
function takeHeapSnapshot() {
  const snapshot = v8.writeHeapSnapshot();
  console.log(`Heap snapshot written to ${snapshot}`);
}

// Monitor memory usage
setInterval(() => {
  const usage = process.memoryUsage();
  console.log({
    rss: `${Math.round(usage.rss / 1024 / 1024)}MB`,
    heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)}MB`,
    heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)}MB`,
    external: `${Math.round(usage.external / 1024 / 1024)}MB`
  });
}, 30000);
```

**3. Request Tracing**

```typescript
import { performance } from 'perf_hooks';

// Middleware to track request performance
app.use((req, res, next) => {
  const start = performance.now();
  
  res.on('finish', () => {
    const duration = performance.now() - start;
    
    metrics.histogram('http_request_duration_ms', duration, {
      method: req.method,
      path: req.path,
      status: res.statusCode
    });
    
    if (duration > 1000) {
      console.warn(`Slow request: ${req.method} ${req.path} - ${duration}ms`);
    }
  });
  
  next();
});
```

### Flame Graphs

```bash
# Install perf tools
npm install -g 0x

# Generate flame graph
0x dist/index.js

# Browser will open with interactive flame graph
```

### Database Query Analysis

```typescript
// Log slow queries
const originalQuery = db.query;
db.query = async function(sql: string, params: any[]) {
  const start = performance.now();
  const result = await originalQuery.call(this, sql, params);
  const duration = performance.now() - start;
  
  if (duration > 100) {
    console.warn(`Slow query (${duration}ms): ${sql}`);
    metrics.increment('slow_queries', {
      query: sql.substring(0, 50)
    });
  }
  
  return result;
};
```

## Caching Strategies

### Multi-Tier Caching

```typescript
class MultiTierCache {
  async get<T>(key: string): Promise<T | null> {
    // L1: In-memory cache (fastest)
    const l1 = this.memoryCache.get<T>(key);
    if (l1) return l1;
    
    // L2: Redis cache (fast)
    const l2 = await this.redis.get(key);
    if (l2) {
      const parsed = JSON.parse(l2);
      this.memoryCache.set(key, parsed);
      return parsed;
    }
    
    // L3: Database (slow)
    const l3 = await this.db.get(key);
    if (l3) {
      this.memoryCache.set(key, l3);
      await this.redis.setex(key, 300, JSON.stringify(l3));
      return l3;
    }
    
    return null;
  }
}
```

### Cache Warming

```typescript
// Warm cache on startup
async function warmCache() {
  const popularQueries = [
    'categories',
    'popular-parts',
    'featured-deals'
  ];
  
  for (const query of popularQueries) {
    const data = await db.query(query);
    await cache.set(query, data, 3600);
  }
}

// Warm cache periodically
cron.schedule('*/30 * * * *', warmCache);
```

## Load Testing

### k6 Performance Test

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 },
    { duration: '5m', target: 1000 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500'],
    'http_req_failed': ['rate<0.01'],
  },
};

export default function() {
  const res = http.get('http://api.example.com/leads');
  
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
```

## Resource Optimization

### Connection Pooling

```typescript
// HTTP connection pooling
const agent = new http.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000,
  freeSocketTimeout: 30000
});

// Use agent for external requests
http.get('http://external-api.com', { agent }, callback);
```

### Worker Threads

```typescript
import { Worker } from 'worker_threads';

// Offload CPU-intensive work to worker threads
function processCPUIntensiveTask(data: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const worker = new Worker('./worker.js', {
      workerData: data
    });
    
    worker.on('message', resolve);
    worker.on('error', reject);
    worker.on('exit', (code) => {
      if (code !== 0) {
        reject(new Error(`Worker stopped with exit code ${code}`));
      }
    });
  });
}
```

## Best Practices

1. **Measure first, optimize second**: Use profiling to identify bottlenecks
2. **Cache aggressively**: Cache at multiple layers
3. **Use async/await properly**: Avoid blocking the event loop
4. **Implement connection pooling**: For databases and external APIs
5. **Optimize database queries**: Use indexes, avoid N+1 queries
6. **Use read replicas**: Distribute read load
7. **Implement circuit breakers**: Prevent cascading failures
8. **Monitor continuously**: Track performance metrics in production
9. **Load test regularly**: Verify performance under load
10. **Set performance budgets**: Define and enforce performance targets

## Performance Checklist

- [ ] Response times meet targets (p95 < 500ms)
- [ ] Database queries optimized (all < 100ms)
- [ ] Indexes created for frequent queries
- [ ] Connection pooling configured
- [ ] Caching implemented at multiple layers
- [ ] Cache hit rate > 85%
- [ ] Compression enabled
- [ ] CDN configured for static assets
- [ ] Async processing for slow operations
- [ ] Circuit breakers implemented
- [ ] Load testing completed
- [ ] Performance monitoring dashboards created
- [ ] Alerts configured for performance degradation
- [ ] Memory leaks identified and fixed
- [ ] CPU usage optimized
- [ ] Error rates < 0.1%

## Related Documentation

- [Scaling Architecture](./SCALING-ARCHITECTURE.md)
- [Caching Strategy](./CACHING-STRATEGY.md)
- [Database Optimization](./DATABASE-OPTIMIZATION.md)
- [Load Testing Guide](./LOAD-TESTING.md)
