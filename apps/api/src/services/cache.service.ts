import Redis from 'ioredis';
import { EventEmitter } from 'events';

/**
 * Redis Cache Service for 2026 Parts Business Finder
 * Implements comprehensive caching strategy for sub-100ms query responses
 */
export interface CacheConfig {
  key: string;
  ttl: number; // Time to live in seconds
  invalidateOn?: string[]; // Events that invalidate this cache
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalOperations: number;
  avgResponseTime: number;
  memoryUsage: number;
  connectedClients: number;
}

export interface CacheMetrics {
  timestamp: Date;
  hits: number;
  misses: number;
  hitRate: number;
  totalOperations: number;
  avgResponseTime: number;
  memoryUsage: number;
  keyCount: number;
}

export class RedisCacheService extends EventEmitter {
  private redis: Redis;
  private cluster: Redis.Cluster | null = null;
  private isCluster: boolean = false;
  private stats: CacheStats = {
    hits: 0,
    misses: 0,
    hitRate: 0,
    totalOperations: 0,
    avgResponseTime: 0,
    memoryUsage: 0,
    connectedClients: 0
  };
  private metricsHistory: CacheMetrics[] = [];
  private readonly maxMetricsHistory: number = 1440; // 24 hours at 1-minute intervals

  constructor(config?: {
    host?: string;
    port?: number;
    password?: string;
    db?: number;
    cluster?: boolean;
    clusterNodes?: Array<{ host: string; port: number }>;
  }) {
    super();
    
    const {
      host = process.env.REDIS_HOST || 'localhost',
      port = parseInt(process.env.REDIS_PORT || '6379'),
      password = process.env.REDIS_PASSWORD,
      db = parseInt(process.env.REDIS_DB || '0'),
      cluster = process.env.REDIS_CLUSTER === 'true',
      clusterNodes = cluster ? [
        { host: process.env.REDIS_CLUSTER_NODE_1 || 'localhost', port: 7000 },
        { host: process.env.REDIS_CLUSTER_NODE_2 || 'localhost', port: 7001 },
        { host: process.env.REDIS_CLUSTER_NODE_3 || 'localhost', port: 7002 }
      ] : []
    } = config || {};

    this.isCluster = cluster;

    if (cluster) {
      this.cluster = new Redis.Cluster(clusterNodes, {
        redisOptions: {
          password,
          db,
          retryDelayOnFailover: 100,
          enableReadyCheck: false,
          maxRetriesPerRequest: 3
        }
      });
      this.redis = this.cluster;
    } else {
      this.redis = new Redis({
        host,
        port,
        password,
        db,
        retryDelayOnFailover: 100,
        enableReadyCheck: false,
        maxRetriesPerRequest: 3,
        lazyConnect: true
      });
    }

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.redis.on('connect', () => {
      console.log('Redis connected');
      this.emit('connected');
    });

    this.redis.on('error', (error) => {
      console.error('Redis error:', error);
      this.emit('error', error);
    });

    this.redis.on('close', () => {
      console.log('Redis connection closed');
      this.emit('disconnected');
    });

    // Update stats periodically
    setInterval(() => {
      this.updateStats();
    }, 30000); // Every 30 seconds
  }

  /**
   * Get a value from cache with automatic statistics tracking
   */
  async get<T>(key: string): Promise<T | null> {
    const startTime = Date.now();
    try {
      const value = await this.redis.get(key);
      
      if (value !== null) {
        this.stats.hits++;
        this.updateHitRate();
      } else {
        this.stats.misses++;
      }
      
      this.stats.totalOperations++;
      this.updateAvgResponseTime(Date.now() - startTime);
      
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Cache get error for key ${key}:`, error);
      this.emit('error', error);
      return null;
    }
  }

  /**
   * Set a value in cache with TTL
   */
  async set<T>(key: string, value: T, ttl?: number): Promise<boolean> {
    const startTime = Date.now();
    try {
      const serialized = JSON.stringify(value);
      
      if (ttl && ttl > 0) {
        await this.redis.setex(key, ttl, serialized);
      } else {
        await this.redis.set(key, serialized);
      }
      
      this.stats.totalOperations++;
      this.updateAvgResponseTime(Date.now() - startTime);
      
      return true;
    } catch (error) {
      console.error(`Cache set error for key ${key}:`, error);
      this.emit('error', error);
      return false;
    }
  }

  /**
   * Set multiple values in cache (pipeline)
   */
  async mset<T>(items: Record<string, { value: T; ttl?: number }>): Promise<boolean> {
    const startTime = Date.now();
    try {
      const pipeline = this.redis.pipeline();
      
      Object.entries(items).forEach(([key, { value, ttl }]) => {
        const serialized = JSON.stringify(value);
        if (ttl && ttl > 0) {
          pipeline.setex(key, ttl, serialized);
        } else {
          pipeline.set(key, serialized);
        }
      });
      
      await pipeline.exec();
      
      this.stats.totalOperations += Object.keys(items).length;
      this.updateAvgResponseTime(Date.now() - startTime);
      
      return true;
    } catch (error) {
      console.error('Cache mset error:', error);
      this.emit('error', error);
      return false;
    }
  }

  /**
   * Get multiple values from cache
   */
  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    const startTime = Date.now();
    try {
      const values = await this.redis.mget(keys);
      
      this.stats.totalOperations++;
      values.forEach(value => {
        if (value !== null) {
          this.stats.hits++;
        } else {
          this.stats.misses++;
        }
      });
      
      this.updateHitRate();
      this.updateAvgResponseTime(Date.now() - startTime);
      
      return values.map(value => value ? JSON.parse(value) : null);
    } catch (error) {
      console.error('Cache mget error:', error);
      this.emit('error', error);
      return keys.map(() => null);
    }
  }

  /**
   * Delete a key from cache
   */
  async del(key: string): Promise<boolean> {
    try {
      await this.redis.del(key);
      return true;
    } catch (error) {
      console.error(`Cache del error for key ${key}:`, error);
      this.emit('error', error);
      return false;
    }
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async delPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        return await this.redis.del(...keys);
      }
      return 0;
    } catch (error) {
      console.error(`Cache delPattern error for pattern ${pattern}:`, error);
      this.emit('error', error);
      return 0;
    }
  }

  /**
   * Check if a key exists
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      console.error(`Cache exists error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Set TTL for an existing key
   */
  async expire(key: string, ttl: number): Promise<boolean> {
    try {
      await this.redis.expire(key, ttl);
      return true;
    } catch (error) {
      console.error(`Cache expire error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get TTL for a key
   */
  async ttl(key: string): Promise<number> {
    try {
      return await this.redis.ttl(key);
    } catch (error) {
      console.error(`Cache ttl error for key ${key}:`, error);
      return -1;
    }
  }

  /**
   * Increment a numeric value
   */
  async incr(key: string, amount: number = 1): Promise<number> {
    try {
      if (amount === 1) {
        return await this.redis.incr(key);
      } else {
        return await this.redis.incrby(key, amount);
      }
    } catch (error) {
      console.error(`Cache incr error for key ${key}:`, error);
      return 0;
    }
  }

  /**
   * Hash operations
   */
  async hget<T>(key: string, field: string): Promise<T | null> {
    try {
      const value = await this.redis.hget(key, field);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Cache hget error for key ${key}, field ${field}:`, error);
      return null;
    }
  }

  async hset<T>(key: string, field: string, value: T): Promise<boolean> {
    try {
      const serialized = JSON.stringify(value);
      await this.redis.hset(key, field, serialized);
      return true;
    } catch (error) {
      console.error(`Cache hset error for key ${key}, field ${field}:`, error);
      return false;
    }
  }

  async hdel(key: string, field: string): Promise<boolean> {
    try {
      await this.redis.hdel(key, field);
      return true;
    } catch (error) {
      console.error(`Cache hdel error for key ${key}, field ${field}:`, error);
      return false;
    }
  }

  async hgetall<T>(key: string): Promise<Record<string, T>> {
    try {
      const hash = await this.redis.hgetall(key);
      const result: Record<string, T> = {};
      
      for (const [field, value] of Object.entries(hash)) {
        try {
          result[field] = JSON.parse(value);
        } catch {
          result[field] = value as any;
        }
      }
      
      return result;
    } catch (error) {
      console.error(`Cache hgetall error for key ${key}:`, error);
      return {};
    }
  }

  /**
   * List operations
   */
  async lpush<T>(key: string, ...values: T[]): Promise<number> {
    try {
      const serialized = values.map(v => JSON.stringify(v));
      return await this.redis.lpush(key, ...serialized);
    } catch (error) {
      console.error(`Cache lpush error for key ${key}:`, error);
      return 0;
    }
  }

  async rpop<T>(key: string): Promise<T | null> {
    try {
      const value = await this.redis.rpop(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Cache rpop error for key ${key}:`, error);
      return null;
    }
  }

  async lrange<T>(key: string, start: number, stop: number): Promise<T[]> {
    try {
      const values = await this.redis.lrange(key, start, stop);
      return values.map(v => JSON.parse(v));
    } catch (error) {
      console.error(`Cache lrange error for key ${key}:`, error);
      return [];
    }
  }

  /**
   * Set operations
   */
  async sadd<T>(key: string, ...members: T[]): Promise<number> {
    try {
      const serialized = members.map(m => JSON.stringify(m));
      return await this.redis.sadd(key, ...serialized);
    } catch (error) {
      console.error(`Cache sadd error for key ${key}:`, error);
      return 0;
    }
  }

  async smembers<T>(key: string): Promise<T[]> {
    try {
      const members = await this.redis.smembers(key);
      return members.map(m => JSON.parse(m));
    } catch (error) {
      console.error(`Cache smembers error for key ${key}:`, error);
      return [];
    }
  }

  async srem<T>(key: string, ...members: T[]): Promise<number> {
    try {
      const serialized = members.map(m => JSON.stringify(m));
      return await this.redis.srem(key, ...serialized);
    } catch (error) {
      console.error(`Cache srem error for key ${key}:`, error);
      return 0;
    }
  }

  /**
   * Cache invalidation based on patterns
   */
  async invalidateByPrefix(prefix: string): Promise<number> {
    const pattern = `${prefix}*`;
    return await this.delPattern(pattern);
  }

  async invalidateByPattern(pattern: string): Promise<number> {
    return await this.delPattern(pattern);
  }

  /**
   * Cache warming strategies
   */
  async warmCache(config: CacheConfig[], loader: (key: string) => Promise<any>): Promise<void> {
    const promises = config.map(async (cfg) => {
      try {
        const data = await loader(cfg.key);
        if (data) {
          await this.set(cfg.key, data, cfg.ttl);
        }
      } catch (error) {
        console.error(`Cache warming error for key ${cfg.key}:`, error);
      }
    });

    await Promise.allSettled(promises);
  }

  /**
   * Batch cache warming with better performance
   */
  async warmCacheBatch(configs: CacheConfig[], loader: (keys: string[]) => Promise<Record<string, any>>): Promise<void> {
    const keys = configs.map(cfg => cfg.key);
    
    try {
      const data = await loader(keys);
      
      const msetItems: Record<string, { value: any; ttl?: number }> = {};
      configs.forEach(cfg => {
        if (data[cfg.key] !== undefined) {
          msetItems[cfg.key] = {
            value: data[cfg.key],
            ttl: cfg.ttl
          };
        }
      });

      if (Object.keys(msetItems).length > 0) {
        await this.mset(msetItems);
      }
    } catch (error) {
      console.error('Cache warming batch error:', error);
    }
  }

  /**
   * Statistics and monitoring
   */
  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? (this.stats.hits / total) * 100 : 0;
  }

  private updateAvgResponseTime(responseTime: number): void {
    const totalOps = this.stats.totalOperations;
    if (totalOps === 1) {
      this.stats.avgResponseTime = responseTime;
    } else {
      this.stats.avgResponseTime = ((this.stats.avgResponseTime * (totalOps - 1)) + responseTime) / totalOps;
    }
  }

  private async updateStats(): Promise<void> {
    try {
      const info = await this.redis.info();
      const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/);
      const clientsMatch = info.match(/connected_clients:([^\r\n]+)/);
      
      if (memoryMatch) {
        this.stats.memoryUsage = this.parseMemorySize(memoryMatch[1]);
      }
      
      if (clientsMatch) {
        this.stats.connectedClients = parseInt(clientsMatch[1], 10);
      }

      // Store metrics for history
      this.addMetricsPoint();
      
      this.emit('stats', this.getStats());
    } catch (error) {
      console.error('Error updating cache stats:', error);
    }
  }

  private parseMemorySize(sizeStr: string): number {
    const units: Record<string, number> = {
      'B': 1,
      'K': 1024,
      'M': 1024 * 1024,
      'G': 1024 * 1024 * 1024
    };

    const match = sizeStr.match(/([\d.]+)([KMG])/);
    if (match) {
      const value = parseFloat(match[1]);
      const unit = match[2].toUpperCase();
      return value * units[unit];
    }
    
    return parseFloat(sizeStr) || 0;
  }

  private addMetricsPoint(): void {
    const metrics: CacheMetrics = {
      timestamp: new Date(),
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: this.stats.hitRate,
      totalOperations: this.stats.totalOperations,
      avgResponseTime: this.stats.avgResponseTime,
      memoryUsage: this.stats.memoryUsage,
      keyCount: 0 // Will be updated separately
    };

    this.metricsHistory.push(metrics);
    
    // Keep only the last N points
    if (this.metricsHistory.length > this.maxMetricsHistory) {
      this.metricsHistory = this.metricsHistory.slice(-this.maxMetricsHistory);
    }
  }

  getStats(): CacheStats {
    return { ...this.stats };
  }

  getMetricsHistory(): CacheMetrics[] {
    return [...this.metricsHistory];
  }

  async getKeyCount(): Promise<number> {
    try {
      const info = await this.redis.info('keyspace');
      let totalKeys = 0;
      
      const dbMatch = info.match(/db0:keys=(\d+)/);
      if (dbMatch) {
        totalKeys = parseInt(dbMatch[1], 10);
      }
      
      return totalKeys;
    } catch (error) {
      console.error('Error getting key count:', error);
      return 0;
    }
  }

  async flush(): Promise<boolean> {
    try {
      await this.redis.flushall();
      this.stats = {
        hits: 0,
        misses: 0,
        hitRate: 0,
        totalOperations: 0,
        avgResponseTime: 0,
        memoryUsage: 0,
        connectedClients: 0
      };
      this.metricsHistory = [];
      return true;
    } catch (error) {
      console.error('Cache flush error:', error);
      return false;
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ healthy: boolean; latency: number; memoryUsage: number }> {
    const start = Date.now();
    
    try {
      await this.redis.ping();
      const latency = Date.now() - start;
      
      const info = await this.redis.info('memory');
      const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/);
      const memoryUsage = memoryMatch ? this.parseMemorySize(memoryMatch[1]) : 0;
      
      return {
        healthy: true,
        latency,
        memoryUsage
      };
    } catch (error) {
      return {
        healthy: false,
        latency: Date.now() - start,
        memoryUsage: 0
      };
    }
  }

  /**
   * Graceful shutdown
   */
  async disconnect(): Promise<void> {
    try {
      await this.redis.quit();
      console.log('Redis cache service disconnected');
    } catch (error) {
      console.error('Error disconnecting Redis:', error);
      this.redis.disconnect();
    }
  }
}

// Predefined cache configurations for 2026 Parts Finder
export const CACHE_CONFIGS: Record<string, CacheConfig> = {
  // Organization settings - cached for 1 hour
  orgSettings: {
    key: 'org:{orgId}:settings',
    ttl: 3600
  },
  
  // User permissions - cached for 30 minutes
  userPermissions: {
    key: 'user:{userId}:permissions',
    ttl: 1800
  },
  
  // Lead counts and summaries - cached for 15 minutes
  leadCounts: {
    key: 'lead:counts:{orgId}',
    ttl: 900
  },
  
  // Deal statistics - cached for 5 minutes
  dealStats: {
    key: 'deal:stats:{orgId}',
    ttl: 300
  },
  
  // Search results - cached for 1 minute (high volatility)
  searchResults: {
    key: 'search:{queryHash}',
    ttl: 60
  },
  
  // Reference data - cached for 24 hours
  referenceData: {
    key: 'ref:{type}',
    ttl: 86400
  },
  
  // User dashboard data - cached for 10 minutes
  dashboardData: {
    key: 'dashboard:{userId}',
    ttl: 600
  },
  
  // Lead details - cached for 5 minutes
  leadDetails: {
    key: 'lead:{leadId}',
    ttl: 300
  },
  
  // Deal details - cached for 5 minutes
  dealDetails: {
    key: 'deal:{dealId}',
    ttl: 300
  }
};

// Export singleton instance
export const cacheService = new RedisCacheService();