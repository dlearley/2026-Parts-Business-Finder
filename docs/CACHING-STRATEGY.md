# Multi-Layer Caching Strategy

## Overview

The Parts Finder 2026 platform implements a comprehensive 5-layer caching strategy to achieve sub-second response times and support 10,000+ concurrent users. This document describes each caching layer, configuration, and best practices.

## Caching Architecture

```
┌───────────────────────────────────────────────────────────────┐
│ Layer 1: Client-Side Cache (Browser)                          │
│ - Service Worker, LocalStorage, IndexedDB                     │
│ - TTL: 1-24 hours                                             │
└────────────────────────────┬──────────────────────────────────┘
                             │ Cache Miss
┌────────────────────────────▼──────────────────────────────────┐
│ Layer 2: CDN Edge Cache (CloudFlare/CloudFront)              │
│ - Global distribution, geographic caching                     │
│ - TTL: 30 minutes - 1 hour                                   │
└────────────────────────────┬──────────────────────────────────┘
                             │ Cache Miss
┌────────────────────────────▼──────────────────────────────────┐
│ Layer 3: Application Cache                                    │
│ - L1: In-process memory (NodeCache)                          │
│ - L2: Redis cluster                                           │
│ - TTL: 5 minutes - 1 hour                                    │
└────────────────────────────┬──────────────────────────────────┘
                             │ Cache Miss
┌────────────────────────────▼──────────────────────────────────┐
│ Layer 4: Database Cache                                       │
│ - Query result caching                                        │
│ - Connection pooling                                          │
│ - Prepared statements                                         │
└────────────────────────────┬──────────────────────────────────┘
                             │ Cache Miss
┌────────────────────────────▼──────────────────────────────────┐
│ Layer 5: Database Query Optimization                          │
│ - Indexes, partitioning                                       │
│ - Materialized views                                          │
│ - Read replicas                                               │
└───────────────────────────────────────────────────────────────┘
```

## Layer 1: Client-Side Cache

### Service Worker

**Implementation**:
```javascript
// Service worker for caching API responses
self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/')) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          return response;
        }
        return fetch(event.request).then((response) => {
          return caches.open('api-cache-v1').then((cache) => {
            cache.put(event.request, response.clone());
            return response;
          });
        });
      })
    );
  }
});
```

**Cache Control Headers**:
```
Cache-Control: public, max-age=3600
ETag: "33a64df551425fcc55e4d42a148795d9f25f89d4"
```

### LocalStorage / IndexedDB

**Use Cases**:
- User preferences
- Session data
- Frequently accessed reference data

## Layer 2: CDN Edge Cache

### CloudFlare Configuration

**Cache Rules**:
```
# Static assets - cache for 24 hours
/static/* 
Cache-Control: public, max-age=86400

# API responses - cache for 5 minutes
/api/public/*
Cache-Control: public, max-age=300

# Dynamic content - no cache
/api/user/*
Cache-Control: private, no-cache
```

**Cache Key Customization**:
- Include query strings for search/filter endpoints
- Exclude authentication headers from cache key
- Include Accept-Language for i18n

### CloudFront Configuration

```yaml
CacheBehavior:
  PathPattern: /api/*
  TargetOriginId: parts-finder-api
  ViewerProtocolPolicy: redirect-to-https
  AllowedMethods: [GET, HEAD, OPTIONS]
  CachedMethods: [GET, HEAD, OPTIONS]
  ForwardedValues:
    QueryString: true
    Headers:
      - Accept
      - Accept-Language
    Cookies:
      Forward: none
  MinTTL: 0
  DefaultTTL: 300
  MaxTTL: 3600
```

## Layer 3: Application Cache

### L1: In-Process Memory (NodeCache)

**Configuration**:
```typescript
const nodeCache = new NodeCache({
  stdTTL: 300,           // 5 minutes default
  checkperiod: 60,       // Check for expired keys every 60s
  useClones: false,      // Don't clone objects (performance)
  maxKeys: 10000        // Limit memory usage
});
```

**Benefits**:
- Ultra-fast (< 1ms access time)
- No network latency
- Automatic memory management

**Limitations**:
- Not shared across pods
- Limited by pod memory
- Lost on pod restart

### L2: Redis Cluster

**Configuration**:
```typescript
const redis = new Redis.Cluster([
  { host: 'redis-1.internal', port: 6379 },
  { host: 'redis-2.internal', port: 6379 },
  { host: 'redis-3.internal', port: 6379 }
], {
  redisOptions: {
    password: process.env.REDIS_PASSWORD,
    tls: true
  },
  maxRedirections: 16,
  retryDelayOnFailover: 100,
  retryDelayOnClusterDown: 300
});
```

**Benefits**:
- Shared across all pods
- Persistent across restarts
- High availability (cluster mode)
- Fast access (< 5ms typical)

**Key Patterns**:
```
# User data
user:{userId}:profile
user:{userId}:preferences

# Search results
search:{query}:{filters}:results
search:{query}:{filters}:count

# Aggregations
stats:daily:{date}
stats:monthly:{month}

# Lists
recent:leads:{userId}
popular:parts:weekly
```

### Cache Implementation

**File**: `src/services/cache-service.ts`

**Key Features**:
- Two-tier caching (L1 + L2)
- Automatic compression for large values
- Pipeline support for batch operations
- Tag-based invalidation
- Circuit breaker for resilience

**Usage**:
```typescript
// Get from cache
const lead = await cacheService.get<Lead>('lead:12345');

// Set with TTL
await cacheService.set('lead:12345', leadData, 600);

// Batch get
const leads = await cacheService.mget<Lead>([
  'lead:1', 'lead:2', 'lead:3'
]);

// Invalidate by pattern
await cacheService.invalidatePattern('user:*');
```

## Cache Invalidation Strategies

### Time-Based (TTL)

**Strategy**: Data expires after a fixed time period

**Best For**:
- Data that changes infrequently
- Acceptable staleness window
- Simple implementation

**Example**:
```typescript
// Cache for 1 hour
await cache.set('stats:daily', data, 3600);
```

### Event-Driven

**Strategy**: Invalidate when data changes

**Best For**:
- Real-time requirements
- Frequently updated data
- Complex dependencies

**Example**:
```typescript
// On user update
async function updateUser(userId, data) {
  await db.users.update(userId, data);
  await cache.del(`user:${userId}:profile`);
  await pubsub.publish('user:updated', { userId });
}
```

### Tag-Based

**Strategy**: Group related cache keys and invalidate together

**Best For**:
- Multiple related keys
- Complex invalidation logic
- Cascade invalidation

**Example**:
```typescript
// Set with tags
await cache.set('lead:123', data, 600, {
  tags: ['user:456', 'company:789']
});

// Invalidate all leads for a company
await cache.invalidateTag('company:789');
```

### Write-Through

**Strategy**: Update cache and database together

**Best For**:
- Read-heavy workloads
- Consistency requirements
- Predictable access patterns

**Example**:
```typescript
async function saveLead(lead) {
  await db.leads.save(lead);
  await cache.set(`lead:${lead.id}`, lead, 600);
  return lead;
}
```

### Write-Behind

**Strategy**: Update cache first, database async

**Best For**:
- Write-heavy workloads
- Acceptable eventual consistency
- Performance critical

**Example**:
```typescript
async function incrementCounter(key) {
  await cache.incr(key);
  await queue.add('sync-counter', { key });
}
```

## Cache Warming

### Application Startup

```typescript
async function warmCache() {
  console.log('Warming cache...');
  
  // Popular search queries
  const popularSearches = await db.getPopularSearches();
  for (const search of popularSearches) {
    const results = await db.search(search.query);
    await cache.set(`search:${search.query}`, results, 3600);
  }
  
  // Reference data
  const categories = await db.getCategories();
  await cache.set('categories:all', categories, 86400);
  
  console.log('Cache warmed');
}
```

### Scheduled Refresh

```typescript
// Refresh cache every hour
cron.schedule('0 * * * *', async () => {
  await warmCache();
});
```

### Predictive Warming

```typescript
// Predict likely next queries based on patterns
async function predictiveWarm(userId) {
  const history = await getUserHistory(userId);
  const predictions = await predictNextQueries(history);
  
  for (const query of predictions) {
    const results = await db.search(query);
    await cache.set(`search:${query}`, results, 600);
  }
}
```

## Cache Performance Optimization

### Compression

**When to Compress**:
- Values > 1KB
- Text/JSON data
- Network transfer cost > CPU cost

**Implementation**:
```typescript
if (serialized.length > 1024) {
  const compressed = await gzip(serialized);
  await redis.set(key, compressed.toString('base64'));
} else {
  await redis.set(key, serialized);
}
```

### Connection Pooling

```typescript
const pool = new Redis.Pool({
  min: 10,
  max: 50,
  idleTimeoutMillis: 30000
});
```

### Pipeline Operations

```typescript
// Batch multiple operations
const pipeline = redis.pipeline();
pipeline.get('key1');
pipeline.get('key2');
pipeline.get('key3');
const results = await pipeline.exec();
```

### Consistent Hashing

**Benefits**:
- Even distribution across nodes
- Minimal redistribution on node changes
- Better scalability

## Monitoring Cache Performance

### Key Metrics

```typescript
interface CacheMetrics {
  hits: number;
  misses: number;
  hitRate: number;
  l1Hits: number;
  l2Hits: number;
  avgResponseTime: number;
  evictions: number;
  memoryUsage: number;
}
```

### Target Metrics

| Metric | Target | Warning | Critical |
|--------|--------|---------|----------|
| Hit Rate | > 85% | < 80% | < 70% |
| Response Time | < 5ms | > 10ms | > 50ms |
| Memory Usage | < 80% | > 85% | > 95% |
| Eviction Rate | < 1% | > 5% | > 10% |

### Grafana Dashboard

**Panels**:
1. Cache Hit Rate (%)
2. Cache Operations/sec
3. Average Response Time
4. Memory Usage by Cache
5. Eviction Rate
6. Top Cached Keys

## Best Practices

1. **Always set TTL**: Prevent unbounded memory growth
2. **Use appropriate key naming**: Consistent, hierarchical, descriptive
3. **Monitor hit rates**: Low hit rate indicates poor caching strategy
4. **Compress large values**: Reduce memory and network usage
5. **Use appropriate data structures**: Lists, sets, sorted sets when needed
6. **Implement circuit breakers**: Protect against cache failures
7. **Version cache keys**: Enable safe schema changes
8. **Use cache-aside pattern**: Application controls caching logic
9. **Invalidate proactively**: Don't rely only on TTL
10. **Test cache failures**: Ensure graceful degradation

## Troubleshooting

### Low Hit Rate

**Symptoms**: Cache hit rate < 70%

**Possible Causes**:
- TTL too short
- High cardinality keys
- Unpredictable access patterns
- Too many unique queries

**Solutions**:
- Increase TTL
- Normalize cache keys
- Implement query result caching
- Add cache warming

### High Memory Usage

**Symptoms**: Redis memory > 80% capacity

**Possible Causes**:
- TTL too long
- Large values
- No eviction policy
- Memory leak

**Solutions**:
- Reduce TTL
- Implement compression
- Configure eviction policy (LRU)
- Monitor for memory leaks

### Cache Stampede

**Symptoms**: Sudden spike in database load when cache expires

**Possible Causes**:
- Popular key expires
- Many requests at once
- No request coalescing

**Solutions**:
- Implement request coalescing
- Stagger TTLs
- Use probabilistic early expiration
- Implement background refresh

## Related Documentation

- [Scaling Architecture](./SCALING-ARCHITECTURE.md)
- [Performance Tuning](./PERFORMANCE-TUNING.md)
- [Database Optimization](./DATABASE-OPTIMIZATION.md)
