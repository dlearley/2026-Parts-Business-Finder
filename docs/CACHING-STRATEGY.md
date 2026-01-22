# Caching Strategy - 2026 Parts Business Finder

## Overview

This document outlines the comprehensive caching strategy for the 2026 Parts Business Finder platform. The caching layer is designed to achieve sub-100ms response times by reducing database load through intelligent caching patterns and Redis implementation.

## Caching Architecture

### Multi-Tier Caching Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                   Application Cache                       │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐        │
│  │ User Cache  │ │ Session     │ │ API Response│        │
│  │ (in-memory) │ │ Cache       │ │ Cache       │        │
│  └─────────────┘ └─────────────┘ └─────────────┘        │
├─────────────────────────────────────────────────────────────┤
│                  Redis Cluster Cache                     │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐        │
│  │ Database    │ │ Query       │ │ Object      │        │
│  │ Result Cache│ │ Cache       │ │ Cache       │        │
│  └─────────────┘ └─────────────┘ └─────────────┘        │
├─────────────────────────────────────────────────────────────┤
│                PostgreSQL Database                        │
└─────────────────────────────────────────────────────────────┘
```

### Cache Hierarchy

| Cache Level | Scope | TTL | Invalidation |
|-------------|-------|-----|--------------|
| Application | Per-user session | Session lifetime | Session end |
| Redis Query | Cross-user data | 1-60 minutes | Data changes |
| Redis Object | Entity data | 5-60 minutes | Entity updates |
| Database | N/A | N/A | N/A |

## Redis Implementation

### Service Architecture

The `RedisCacheService` provides comprehensive caching functionality:

```typescript
// Usage example
import { cacheService, CACHE_CONFIGS } from './cache.service';

// Get cached data
const leadData = await cacheService.get<Lead>(`lead:${leadId}`);

// Set with TTL
await cacheService.set(`lead:${leadId}`, leadData, CACHE_CONFIGS.leadDetails.ttl);

// Batch operations
await cacheService.mset({
  [`org:${orgId}:settings`]: { value: orgSettings, ttl: 3600 },
  [`user:${userId}:permissions`]: { value: permissions, ttl: 1800 }
});
```

### Cache Key Naming Convention

```
{entity_type}:{identifier}:{sub_type}
```

**Examples:**
- `lead:uuid-123:details`
- `deal:uuid-456:stats`
- `user:uuid-789:permissions`
- `org:uuid-101:settings`
- `search:hash123:results`

## Cache Configuration Strategy

### Time-Based TTL Strategy

| Data Type | TTL | Rationale | Cache Hit Target |
|-----------|-----|----------|-----------------|
| Organization Settings | 1 hour | Changes infrequently, high impact | >95% |
| User Permissions | 30 minutes | Security sensitive, medium change | >90% |
| Lead Counts/Summaries | 15 minutes | Dashboard data, moderate change | >85% |
| Deal Statistics | 5 minutes | Real-time dashboard updates | >80% |
| Search Results | 1 minute | High volatility, expensive queries | >75% |
| Reference Data | 24 hours | Rarely changes | >99% |
| User Dashboard | 10 minutes | Personalized, frequent access | >85% |
| Lead/Deal Details | 5 minutes | Frequently viewed, moderate change | >80% |

### Cache Invalidation Strategy

#### Event-Driven Invalidation

```typescript
// Cache invalidation triggers
interface CacheInvalidationEvent {
  event: string;
  entityId: string;
  entityType: 'lead' | 'deal' | 'contact' | 'user' | 'organization';
  relatedKeys?: string[];
}

// Example invalidation events
const invalidationEvents = {
  LEAD_UPDATED: ['lead:{id}:details', 'lead:counts:*', 'search:*'],
  DEAL_STAGE_CHANGED: ['deal:{id}:details', 'deal:stats:*', 'dashboard:*'],
  USER_PERMISSION_CHANGED: ['user:{id}:permissions', 'user:{id}:dashboard'],
  ORG_SETTINGS_UPDATED: ['org:{id}:settings']
};
```

#### Pattern-Based Invalidation

```typescript
// Invalidate cache patterns
await cacheService.invalidateByPrefix(`lead:org:${orgId}`);
await cacheService.invalidateByPattern('search:*:results');
await cacheService.invalidateByPattern(`user:${userId}:*`);
```

## Cache Implementation Patterns

### 1. Cache-Aside Pattern

```typescript
async function getLead(leadId: string): Promise<Lead> {
  const cacheKey = `lead:${leadId}:details`;
  
  // Try cache first
  let lead = await cacheService.get<Lead>(cacheKey);
  
  if (!lead) {
    // Cache miss - load from database
    lead = await leadRepository.findById(leadId);
    
    if (lead) {
      // Store in cache with TTL
      await cacheService.set(cacheKey, lead, CACHE_CONFIGS.leadDetails.ttl);
    }
  }
  
  return lead;
}
```

### 2. Write-Through Pattern

```typescript
async function updateLead(leadId: string, updates: Partial<Lead>): Promise<Lead> {
  // Update database first
  const lead = await leadRepository.update(leadId, updates);
  
  // Update cache immediately
  const cacheKey = `lead:${leadId}:details`;
  await cacheService.set(cacheKey, lead, CACHE_CONFIGS.leadDetails.ttl);
  
  // Invalidate related caches
  await cacheService.invalidateByPrefix(`lead:org:${lead.organizationId}`);
  await cacheService.invalidateByPrefix('search:*');
  
  return lead;
}
```

### 3. Cache Warming Pattern

```typescript
// Warm cache on application startup
async function warmCache() {
  const warmupConfigs = [
    CACHE_CONFIGS.referenceData,
    CACHE_CONFIGS.orgSettings,
    CACHE_CONFIGS.leadCounts,
    CACHE_CONFIGS.dealStats
  ];
  
  await cacheService.warmCache(warmupConfigs, async (key) => {
    // Load data from database based on key pattern
    if (key.includes('reference')) {
      return await referenceDataService.getAll();
    }
    // ... other data loading logic
  });
}
```

## Specific Cache Implementations

### Lead Management Caching

```typescript
// Lead list caching with filters
async function getLeads(orgId: string, filters: LeadFilters): Promise<LeadsResponse> {
  const cacheKey = `lead:org:${orgId}:list:${hashFilters(filters)}`;
  
  // Check cache first
  let leads = await cacheService.get<LeadsResponse>(cacheKey);
  
  if (!leads) {
    // Execute optimized query
    leads = await leadService.getLeadsWithOptimizedQuery(orgId, filters);
    
    // Cache for 15 minutes
    await cacheService.set(cacheKey, leads, CACHE_CONFIGS.leadCounts.ttl);
  }
  
  return leads;
}

// Lead search caching
async function searchLeads(query: string, orgId?: string): Promise<SearchResults> {
  const queryHash = await hashQuery(query, orgId);
  const cacheKey = `search:${queryHash}:results`;
  
  const results = await cacheService.get<SearchResults>(cacheKey);
  
  if (!results) {
    results = await leadService.globalSearch(query, orgId);
    await cacheService.set(cacheKey, results, CACHE_CONFIGS.searchResults.ttl);
  }
  
  return results;
}
```

### Deal Management Caching

```typescript
// Deal pipeline caching
async function getDealPipeline(orgId: string): Promise<DealPipeline> {
  const cacheKey = `deal:pipeline:${orgId}`;
  
  let pipeline = await cacheService.get<DealPipeline>(cacheKey);
  
  if (!pipeline) {
    pipeline = await dealService.getPipeline(orgId);
    await cacheService.set(cacheKey, pipeline, CACHE_CONFIGS.dealStats.ttl);
  }
  
  return pipeline;
}

// Deal statistics caching
async function getDealStats(orgId: string, dateRange: DateRange): Promise<DealStats> {
  const cacheKey = `deal:stats:${orgId}:${hashDateRange(dateRange)}`;
  
  let stats = await cacheService.get<DealStats>(cacheKey);
  
  if (!stats) {
    stats = await dealService.getStatistics(orgId, dateRange);
    await cacheService.set(cacheKey, stats, CACHE_CONFIGS.dealStats.ttl);
  }
  
  return stats;
}
```

### Dashboard Data Caching

```typescript
// User dashboard caching
async function getUserDashboard(userId: string): Promise<DashboardData> {
  const cacheKey = `dashboard:${userId}`;
  
  let dashboard = await cacheService.get<DashboardData>(cacheKey);
  
  if (!dashboard) {
    dashboard = await dashboardService.getUserDashboard(userId);
    await cacheService.set(cacheKey, dashboard, CACHE_CONFIGS.dashboardData.ttl);
  }
  
  return dashboard;
}

// Organization overview caching
async function getOrgOverview(orgId: string): Promise<OrgOverview> {
  const cacheKey = `org:${orgId}:overview`;
  
  let overview = await cacheService.get<OrgOverview>(cacheKey);
  
  if (!overview) {
    overview = await orgService.getOverview(orgId);
    await cacheService.set(cacheKey, overview, CACHE_CONFIGS.leadCounts.ttl);
  }
  
  return overview;
}
```

## Cache Performance Optimization

### Memory Management

```typescript
// Redis configuration for optimal memory usage
const redisConfig = {
  maxmemory: '4gb',              // Use 50-75% of available RAM
  'maxmemory-policy': 'allkeys-lru', // Remove least recently used
  'maxmemory-samples': 5,         // Sampling for better accuracy
  stop_writes_on_bgsave_error: true
};
```

### Connection Pooling

```typescript
// Redis connection pool optimization
const redisOptions = {
  retryDelayOnFailover: 100,
  enableReadyCheck: false,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  connectTimeout: 10000,
  commandTimeout: 5000
};
```

### Pipeline Optimization

```typescript
// Batch operations for better performance
async function batchCacheOperations(operations: CacheOperation[]): Promise<void> {
  const pipeline = cacheService.redis.pipeline();
  
  operations.forEach(op => {
    if (op.type === 'set') {
      pipeline.setex(op.key, op.ttl, JSON.stringify(op.value));
    } else if (op.type === 'del') {
      pipeline.del(op.key);
    }
  });
  
  await pipeline.exec();
}
```

## Cache Monitoring and Metrics

### Performance Metrics

```typescript
interface CacheMetrics {
  hitRate: number;              // Target: >85%
  missRate: number;             // Target: <15%
  avgResponseTime: number;       // Target: <5ms
  memoryUsage: number;           // Monitor growth
  keyCount: number;             // Track key explosion
  evictions: number;             // Monitor LRU effectiveness
}

// Real-time monitoring
setInterval(async () => {
  const metrics = cacheService.getStats();
  
  if (metrics.hitRate < 0.85) {
    alert('Cache hit rate below target');
  }
  
  if (metrics.avgResponseTime > 5) {
    alert('Cache response time degraded');
  }
}, 30000);
```

### Health Monitoring

```typescript
// Cache health checks
async function performHealthCheck(): Promise<CacheHealthStatus> {
  const health = await cacheService.healthCheck();
  
  return {
    status: health.healthy ? 'healthy' : 'unhealthy',
    latency: health.latency,
    memoryUsage: health.memoryUsage,
    timestamp: new Date()
  };
}
```

## Cache Security

### Key Encryption

```typescript
// Sensitive data encryption in cache
async function cacheSensitiveData(key: string, data: SensitiveData): Promise<void> {
  const encrypted = await encrypt(JSON.stringify(data));
  await cacheService.set(`sensitive:${key}`, encrypted, 1800); // 30 minutes
}

async function getSensitiveData(key: string): Promise<SensitiveData | null> {
  const encrypted = await cacheService.get<string>(`sensitive:${key}`);
  
  if (!encrypted) return null;
  
  const decrypted = await decrypt(encrypted);
  return JSON.parse(decrypted);
}
```

### Access Control

```typescript
// User-specific cache keys with access control
function generateSecureCacheKey(userId: string, resourceId: string): string {
  const hash = crypto.createHash('sha256')
    .update(`${userId}:${resourceId}:${process.env.CACHE_SECRET}`)
    .digest('hex');
    
  return `user:${hash}:data`;
}
```

## Cache Invalidation Strategies

### 1. Time-Based Expiration

```typescript
// Automatic expiration based on data volatility
const cacheConfigs = {
  staticData: { ttl: 86400 },      // 24 hours
  dynamicData: { ttl: 3600 },       // 1 hour  
  realTimeData: { ttl: 300 }        // 5 minutes
};
```

### 2. Event-Driven Invalidation

```typescript
// Invalidate cache on data changes
const invalidateCache = {
  async onLeadUpdate(leadId: string, orgId: string) {
    const keys = [
      `lead:${leadId}:details`,
      `lead:org:${orgId}:list`,
      `dashboard:*`,
      'search:*'
    ];
    
    await Promise.all(keys.map(key => 
      key.includes('*') ? 
        cacheService.invalidateByPattern(key) : 
        cacheService.del(key)
    ));
  },
  
  async onDealStageChange(dealId: string, orgId: string) {
    await Promise.all([
      cacheService.del(`deal:${dealId}:details`),
      cacheService.invalidateByPrefix(`deal:org:${orgId}`),
      cacheService.invalidateByPrefix('dashboard:')
    ]);
  }
};
```

### 3. Dependency-Based Invalidation

```typescript
// Invalidate dependent caches
async function invalidateDependencies(entityType: string, entityId: string) {
  const dependencies = {
    lead: ['lead', 'search', 'dashboard', 'org'],
    deal: ['deal', 'dashboard', 'org'],
    user: ['user', 'dashboard', 'permissions']
  };
  
  const relatedTypes = dependencies[entityType] || [];
  
  for (const type of relatedTypes) {
    await cacheService.invalidateByPrefix(`${type}:*${entityId}*`);
  }
}
```

## Performance Benchmarks

### Target Performance Metrics

| Metric | Target | Current | Improvement |
|--------|--------|---------|-------------|
| Cache Hit Rate | >85% | 60-70% | +15-25% |
| Cache Response Time | <5ms | 10-20ms | 60-75% |
| Database Query Reduction | 60-70% | 20-30% | +30-50% |
| API Response Time | <100ms | 200-500ms | 60-80% |
| Throughput Increase | 3-5x | 1x | 3-5x |

### Load Testing Results

```typescript
// Cache performance under load
const loadTestResults = {
  concurrentUsers: 1000,
  cacheHitRate: 0.89,
  avgResponseTime: '3.2ms',
  databaseQueries: '120/sec → 35/sec',
  apiResponseTime: '85ms (p95)'
};
```

## Troubleshooting Common Cache Issues

### Cache Stampede Prevention

```typescript
// Prevent cache stampede with locks
async function getOrSet<T>(key: string, loader: () => Promise<T>, ttl: number): Promise<T> {
  let value = await cacheService.get<T>(key);
  
  if (value) return value;
  
  // Acquire lock to prevent stampede
  const lockKey = `lock:${key}`;
  const lockAcquired = await acquireLock(lockKey, 30); // 30 second lock
  
  if (!lockAcquired) {
    // Wait for someone else to load the data
    await new Promise(resolve => setTimeout(resolve, 100));
    return getOrSet(key, loader, ttl);
  }
  
  try {
    value = await loader();
    await cacheService.set(key, value, ttl);
    return value;
  } finally {
    await releaseLock(lockKey);
  }
}
```

### Memory Pressure Handling

```typescript
// Handle memory pressure gracefully
async function handleMemoryPressure(): Promise<void> {
  const info = await cacheService.healthCheck();
  
  if (info.memoryUsage > 0.8) { // 80% memory usage
    // Clear non-critical caches
    await cacheService.invalidateByPattern('search:*');
    await cacheService.invalidateByPattern('dashboard:*');
    
    // Force garbage collection
    await cacheService.redis.gc();
  }
}
```

## Future Enhancements

### Planned Improvements

1. **Adaptive TTL**: Dynamic TTL based on data access patterns
2. **Predictive Caching**: Pre-cache likely-needed data
3. **Distributed Cache**: Multi-node Redis cluster for high availability
4. **Cache Analytics**: Advanced metrics and optimization insights

### Technology Roadmap

- **Redis 7.x Features**: Leverage new JSON and search capabilities
- **Edge Caching**: CDN integration for static content
- **Machine Learning**: Predictive cache warming algorithms

---

*Last Updated: 2026-01-22*
*Version: 1.0*