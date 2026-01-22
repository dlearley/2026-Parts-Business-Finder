# ADR 004: Redis for Caching and Message Queue

## Status
Accepted

## Date
2024-01-22

## Context

The 2026 Parts Business Finder platform requires:
- Sub-millisecond response times for frequently accessed data
- Rate limiting to prevent API abuse
- Session storage for authenticated users
- Background job queuing for asynchronous processing
- Real-time event streaming between services
- Distributed locking for critical operations
- Geospatial queries for dealer location services

**Access Patterns:**
- User sessions: 100,000+ active sessions
- API rate limiting: 1,000+ req/min per client
- Cached query results: 10,000+ queries/min
- Background jobs: 5,000+ jobs/hour at peak
- Real-time events: 1,000+ events/min

**Key Requirements:**
- Sub-millisecond latency for cached data
- High availability and automatic failover
- Persistence for critical data (sessions, queues)
- Pub/sub messaging for real-time features
- Support for complex data structures
- Horizontal scalability for growing workloads

## Decision

We will use **Redis** with the following configuration:

### Redis Setup
- **Version**: Redis 7.2 (latest stable)
- **Hosting**: Amazon ElastiCache for Redis
- **Architecture**: Redis Cluster with 6 nodes (3 master, 3 replica)
- **Instance Type**: cache.r6g.large (2 vCPU, 13GB RAM) per node
- **Persistence**: AOF (Append Only File) with fsync every second
- **Backup**: Automated daily snapshots
- **High Availability**: Multi-AZ deployment with automatic failover

### Use Cases
1. **Caching Layer** (Primary use)
   - API response caching
   - Database query result caching
   - Session storage (fast, persistent)
   - Rate limiting counters
   - Computed data caching

2. **Message Queue** (Secondary use)
   - Background job queuing (Bull Queue)
   - Event streaming between services
   - Task scheduling and delayed jobs

3. **Real-time Features**
   - Pub/sub for real-time notifications
   - WebSocket session storage
   - Live dashboard data

4. **Distributed Systems**
   - Distributed locking
   - Leader election
   - Rate limiting (sliding window)

### Data Structure Usage
- **Strings**: Session data, cached responses, counters
- **Hashes**: User profiles, complex objects
- **Lists**: Job queues, activity feeds
- **Sets**: Unique visitors, tags, relationships
- **Sorted Sets**: Leaderboards, time-series data, sorted feeds
- **Streams**: Event sourcing, message queues
- **Geospatial**: Dealer location searches, nearest dealer queries

## Consequences

### Positive
- ✅ **Extremely fast**: Sub-millisecond latency for most operations
- ✅ **Versatile**: Multiple data structures for different use cases
- ✅ **High availability**: Automatic failover with cluster setup
- ✅ **Persistence**: AOF ensures minimal data loss
- ✅ **Pub/sub**: Built-in messaging for real-time features
- ✅ **Atomic operations**: Lua scripting for complex operations
- ✅ **Scalable**: Redis Cluster provides horizontal scaling
- ✅ **Mature ecosystem**: Well-supported, extensive client libraries
- ✅ **AWS integration**: ElastiCache handles backups, monitoring, patching
- ✅ **Cost-effective**: In-memory performance at reasonable cost

### Negative
- ❌ **Memory limitations**: All data must fit in RAM (13GB per node)
- ❌ **Eventual consistency**: Replication lag in cluster mode
- ❌ **Single-threaded**: One Redis process per node (use cluster for parallelism)
- ❌ **Persistence trade-offs**: AOF fsync policy balances durability vs. performance
- ❌ **Cost at scale**: Can become expensive for very large datasets
- ❌ **Complexity**: Redis Cluster client requirements and operation complexity

### Neutral
- 🟡 **Data size constraints**: Need to carefully manage memory usage
- 🟡 **Eviction policies**: Must configure appropriate eviction for cache use
- 🟡 **Warmup time**: Cache cold starts can impact performance

## Alternatives Considered

### 1. Memcached
**Description**: Simple, in-memory key-value cache

**Pros:**
- Very simple to operate
- Extremely fast (slightly faster than Redis for simple ops)
- Multi-threaded (better CPU utilization)
- Low memory overhead
- Mature and stable

**Cons:**
- Only supports simple key-value pairs
- No persistence
- No pub/sub
- No data structures (lists, sets, etc.)
- No built-in clustering (client-side sharding)
- Limited to caching only

**Decision**: Rejected. Too limited - we need persistence, pub/sub, and rich data structures.

### 2. Amazon DynamoDB
**Description**: Managed NoSQL database service

**Pros:**
- Fully managed (no operational overhead)
- Auto-scaling
- Very fast (single-digit ms latency)
- Pay-per-request pricing
- Global tables for multi-region

**Cons:**
- Expensive for high read/write rates
- Limited query flexibility
- No pub/sub
- No native rate limiting
- Higher latency than in-memory (3-10ms vs. sub-ms)
- AWS vendor lock-in

**Decision**: Rejected. Redis provides better performance and more features for our use cases.

### 3. Apache Kafka
**Description**: Distributed streaming platform

**Pros:**
- Designed for event streaming
- High throughput
- Persistent event log
- Excellent for data pipelines
- Strong ordering guarantees

**Cons:**
- Higher latency than Redis
- Complex operational overhead
- Overkill for simple message queuing
- Not suitable for caching
- Requires Zookeeper

**Decision**: Rejected. While good for event streaming, it doesn't meet our caching needs.

### 4. RabbitMQ
**Description**: Traditional message broker

**Pros:**
- Mature messaging platform
- Advanced routing capabilities
- Multiple protocol support
- Good for complex messaging patterns

**Cons:**
- Not designed for caching
- Higher latency than Redis
- More complex to operate
- Lower throughput for simple scenarios

**Decision**: Rejected. Doesn't provide caching capabilities we need.

### 5. Apache Pulsar
**Description**: Cloud-native distributed messaging and streaming

**Pros:**
- Unified messaging model (queue + streaming)
- Multi-tenant
- Geo-replication
- High performance

**Cons:**
- Smaller ecosystem
- Less mature than Kafka
- Operational complexity
- Not suitable for caching
- Limited client library support

**Decision**: Rejected. Same issues as Kafka - doesn't meet caching requirements.

### 6. Separate Tools for Caching and Queuing
**Description**: Use Memcached for caching + RabbitMQ for queuing

**Pros:**
- Best-of-breed for each use case
- Optimize each tool for specific needs
- Independent scaling

**Cons:**
- Multiple systems to operate
- Different client libraries and APIs
- Complex operations and monitoring
- Higher total cost
- More points of failure

**Decision**: Rejected. Increased operational complexity outweighs minor performance gains.

## Implementation Strategy

### Phase 1: Basic Setup (Weeks 1-2)
- [ ] Provision ElastiCache Redis cluster (dev/staging)
- [ ] Configure Redis Cluster with 3 shards (6 nodes total)
- [ ] Set up persistence (AOF) and backup
- [ ] Configure security groups and network access
- [ ] Install Redis client libraries in services
- [ ] Implement basic caching in API services

### Phase 2: Caching Layer (Weeks 3-5)
- [ ] Implement caching service wrapper
- [ ] Add response caching to API endpoints
- [ ] Implement cache invalidation strategies
- [ ] Set up monitoring and alerting
- [ ] Implement distributed caching patterns
- [ ] Add cache warming for critical data

### Phase 3: Session & Rate Limiting (Weeks 6-7)
- [ ] Implement session storage in Redis
- [ ] Add rate limiting middleware
- [ ] Configure appropriate TTLs for different data types
- [ ] Implement sliding window rate limiting
- [ ] Add session cleanup and rotation

### Phase 4: Background Jobs & Events (Weeks 8-10)
- [ ] Set up Bull Queue for job processing
- [ ] Implement worker services
- [ ] Configure job priorities and retries
- [ ] Set up event streaming with Redis Streams
- [ ] Implement pub/sub for real-time features
- [ ] Add dead letter queue handling

### Phase 5: Optimization (Weeks 11-12)
- [ ] Performance testing and tuning
- [ ] Memory usage optimization
- [ ] Eviction policy configuration
- [ ] Client connection pooling optimization
- [ ] Pipeline and Lua script optimizations
- [ ] Cluster client optimization

## Configuration

### Redis Configuration
```conf
# redis.conf optimized for ElastiCache
maxmemory-policy allkeys-lru   # For cache use cases
appendonly yes                  # Enable AOF persistence
appendfsync everysec            # Fsync every second
cluster-enabled yes             # Enable cluster mode
cluster-require-full-coverage no # Allow partial cluster availability
save ""                         # Disable RDB snapshots (using AOF)
maxmemory 10gb                  # Leave headroom on 13GB instance
tcp-keepalive 300               # Detect dead connections
timeout 300                     # Close idle connections
lua-time-limit 5000             # Lua script timeout (ms)
```

### Connection Pooling
```typescript
// redis.config.ts
export const redisConfig: RedisConfig = {
  cluster: [
    { host: 'cache001.partsfinder.abc1.cache.amazonaws.com', port: 6379 },
    { host: 'cache002.partsfinder.abc2.cache.amazonaws.com', port: 6379 },
    { host: 'cache003.partsfinder.abc3.cache.amazonaws.com', port: 6379 }
  ],
  options: {
    enableAutoPipelining: true,
    enableOfflineQueue: false,
    lazyConnect: true,
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3,
    redisOptions: {
      password: process.env.REDIS_PASSWORD,
      keepAlive: 30000,
      connectTimeout: 10000,
      commandTimeout: 5000,
      tls: process.env.NODE_ENV === 'production' ? {} : undefined
    }
  }
};
```

### Bull Queue Configuration
```typescript
// queue.config.ts
export const emailQueue = new Bull('email', {
  redis: redisConfig.cluster,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000
    },
    removeOnComplete: 100, // Keep last 100 completed
    removeOnFail: 1000     // Keep last 1000 failed
  },
  limiter: {
    max: 100,              // Max 100 jobs per duration
    duration: 1000         // Per 1000ms
  }
});
```

## Monitoring & Alerting

### Key Metrics to Monitor
- **Performance**: Latency (p50, p95, p99), command processing time
- **Memory**: Used memory, memory fragmentation, cache hit rate
- **Connections**: Connected clients, blocked clients, connection pool usage
- **Persistence**: AOF file size, last save time, failed writes
- **Cluster**: Node status, slots distribution, failover events
- **Errors**: Rejected connections, command errors, synchronization issues

### Alert Thresholds
- **Critical**: Node down, cluster degraded, OOM errors
- **High**: Memory usage > 85%, high latency > 10ms, replica lag > 1s
- **Medium**: Connection pool exhaustion > 80%, cache hit rate < 70%
- **Low**: Slow commands, replication delays

## Security Configuration

### Network Security
```typescript
// Security group configuration
const redisSecurityGroup = new aws.ec2.SecurityGroup('redis-sg', {
  name: 'redis-cluster-sg',
  description: 'Security group for Redis cluster',
  vpcId: vpc.id,
  ingress: [
    // Only allow from application subnets
    {
      protocol: 'tcp',
      fromPort: 6379,
      toPort: 6379,
      securityGroups: [applicationSg.id]
    },
    // ElastiCache console access
    {
      protocol: 'tcp',
      fromPort: 6379,
      toPort: 6379,
      cidrBlocks: ['10.0.0.0/8'] // Internal network only
    }
  ]
});

// Enable encryption in transit and at rest
const redisCluster = new aws.elasticache.ReplicationGroup('redis', {
  replicationGroupId: 'partsfinder-redis',
  replicationGroupDescription: 'Parts Business Finder Redis Cluster',
  nodeType: 'cache.r6g.large',
  port: 6379,
  parameterGroupName: 'default.redis7.cluster.on',
  automaticFailoverEnabled: true,
  autoMinorVersionUpgrade: true,
  atRestEncryptionEnabled: true,
  transitEncryptionEnabled: true,
  authToken: process.env.REDIS_PASSWORD,
  numNodeGroups: 3,
  replicasPerNodeGroup: 1
});
```

## Capacity Planning

### Memory Usage Projections
Based on current and projected load:

**Year 1 Projections:**
- Sessions: 100,000 active sessions × 2KB = 200MB
- Cache: 50,000 cached items × 10KB = 500MB
- Rate limiting: 1,000,000 counters × 100B = 100MB
- Job queues: 10,000 jobs × 5KB = 50MB
- Events: 50,000 events × 2KB = 100MB
- **Total per shard**: ~950MB × 3 shards = 2.85GB
- **With overhead**: ~4GB (well within 13GB per node)

**Year 2 Projections**: 
- 3x data growth = ~12GB
- Still within capacity, but monitor and scale up to cache.r6g.xlarge if needed

### Performance Targets
- **Ping latency**: < 1ms
- **Simple GET/SET**: < 5ms
- **Complex operations**: < 20ms
- **Cluster operations**: < 50ms
- **Throughput**: 100,000+ ops/sec per shard

## References

- [Redis Official Documentation](https://redis.io/documentation)
- [Redis Cluster Specification](https://redis.io/topics/cluster-tutorial)
- [AWS ElastiCache Best Practices](https://docs.aws.amazon.com/AmazonElastiCache/latest/red-ug/BestPractices.html)
- [Redis in Action](https://www.amazon.com/Redis-Action-Josiah-L-Carlson/dp/1617291651)
- [Bull Queue Documentation](https://github.com/OptimalBits/bull)

## Decision Makers
- CTO: Jane Smith
- VP Engineering: John Doe
- Lead Architect: Bob Johnson
- DevOps Lead: Mike Chen
- Senior Developer: Lisa Wang

## Sign-off
- ✅ Jane Smith, CTO
- ✅ John Doe, VP Engineering
- ✅ Bob Johnson, Principal Architect
- ✅ Mike Chen, DevOps Lead
- ✅ Lisa Wang, Senior Developer

## Future Considerations

### Potential Future Changes
1. **MemoryDB for Redis**: Fully in-memory with ultra-low latency if needed
2. **Redis Enterprise**: Advanced features (modules, Active-Active Geo-Distribution)
3. **Larger instances**: Scale up to cache.r6g.xlarge or 2xlarge as needed
4. **More shards**: Add shards to cluster for horizontal scaling
5. **Tiered storage**: Use different Redis instances for different data tiers

### Migration Path
- ElastiCache supports online scaling
- Can upgrade node types without downtime
- Can add/remove shards from cluster
- Backup/restore for major reconfigurations