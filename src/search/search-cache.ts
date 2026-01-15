import Redis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
}

export class SearchCache {
  private static instance: SearchCache;
  private client: Redis | null = null;
  private stats: { hits: number; misses: number } = { hits: 0, misses: 0 };

  private constructor() {}

  public static getInstance(): SearchCache {
    if (!SearchCache.instance) {
      SearchCache.instance = new SearchCache();
    }
    return SearchCache.instance;
  }

  public async initialize(): Promise<void> {
    if (this.client) {
      return;
    }

    try {
      this.client = new Redis({
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password || undefined,
        db: config.redis.db,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        lazyConnect: true,
      });

      this.client.on('error', (error) => {
        logger.error('Redis cache error', { error });
      });

      this.client.on('connect', () => {
        logger.info('Redis cache connected', {
          host: config.redis.host,
          port: config.redis.port,
        });
      });

      this.client.on('close', () => {
        logger.warn('Redis cache connection closed');
      });

      await this.client.connect();
      logger.info('Search cache initialized');
    } catch (error) {
      logger.error('Error initializing search cache', { error });
      this.client = null;
    }
  }

  public async get<T>(key: string): Promise<T | null> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const data = await this.client!.get(key);
      if (data) {
        this.stats.hits++;
        return JSON.parse(data) as T;
      }
      this.stats.misses++;
      return null;
    } catch (error) {
      logger.error('Error getting from cache', { key, error });
      this.stats.misses++;
      return null;
    }
  }

  public async set(key: string, value: any, ttl?: number): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const serialized = JSON.stringify(value);
      const expire = ttl ?? config.search.cacheTTL;
      await this.client!.setex(key, expire, serialized);
      return true;
    } catch (error) {
      logger.error('Error setting cache', { key, error });
      return false;
    }
  }

  public async delete(key: string): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      await this.client!.del(key);
      return true;
    } catch (error) {
      logger.error('Error deleting from cache', { key, error });
      return false;
    }
  }

  public async invalidateByPattern(pattern: string): Promise<number> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const keys = await this.client!.keys(pattern);

      if (keys.length === 0) {
        return 0;
      }

      await this.client!.del(...keys);

      logger.info('Cache keys invalidated', { pattern, count: keys.length });
      return keys.length;
    } catch (error) {
      logger.error('Error invalidating cache by pattern', { pattern, error });
      return 0;
    }
  }

  public async clear(): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      await this.client!.flushdb();
      this.stats = { hits: 0, misses: 0 };
      logger.info('Cache cleared');
      return true;
    } catch (error) {
      logger.error('Error clearing cache', { error });
      return false;
    }
  }

  public async mget<T>(keys: string[]): Promise<(T | null)[]> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const values = await this.client!.mget(...keys);
      return values.map((value) => {
        if (value) {
          this.stats.hits++;
          return JSON.parse(value) as T;
        }
        this.stats.misses++;
        return null;
      });
    } catch (error) {
      logger.error('Error doing mget from cache', { keys, error });
      return keys.map(() => null);
    }
  }

  public async mset(entries: Array<{ key: string; value: any }>, ttl?: number): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const pipeline = this.client!.pipeline();
      const expire = ttl ?? config.search.cacheTTL;

      for (const entry of entries) {
        const serialized = JSON.stringify(entry.value);
        pipeline.setex(entry.key, expire, serialized);
      }

      await pipeline.exec();
      return true;
    } catch (error) {
      logger.error('Error doing mset in cache', { error });
      return false;
    }
  }

  public async getStats(): Promise<CacheStats> {
    const total = this.stats.hits + this.stats.misses;
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: total > 0 ? (this.stats.hits / total) * 100 : 0,
    };
  }

  public async getRedisInfo(): Promise<any> {
    if (!this.client) {
      await this.initialize();
    }

    try {
      const info = await this.client!.info('stats');
      const keyCount = await this.client!.dbsize();

      return {
        info,
        keyCount,
      };
    } catch (error) {
      logger.error('Error getting Redis info', { error });
      return null;
    }
  }

  public async warmCache(entries: Array<{ key: string; value: any }>): Promise<void> {
    if (!entries.length) {
      return;
    }

    try {
      await this.mset(entries);
      logger.info('Cache warmed', { count: entries.length });
    } catch (error) {
      logger.error('Error warming cache', { error });
    }
  }

  public async close(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      logger.info('Search cache closed');
    }
  }

  public resetStats(): void {
    this.stats = { hits: 0, misses: 0 };
  }
}

export const searchCache = SearchCache.getInstance();
