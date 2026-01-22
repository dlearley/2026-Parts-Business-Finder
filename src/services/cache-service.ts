import Redis, { Cluster } from 'ioredis';
import NodeCache from 'node-cache';
import { promisify } from 'util';
import { gzip, gunzip } from 'zlib';
import { RedisClusterConfig, CacheOptimization } from '../types';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

export class MultiLayerCacheService {
  private l1Cache: NodeCache;
  private l2Cache: Redis | Cluster;
  private compressionThreshold: number;
  private metrics: {
    hits: number;
    misses: number;
    l1Hits: number;
    l2Hits: number;
  };

  constructor(
    redisConfig: RedisClusterConfig,
    optimization: CacheOptimization
  ) {
    this.l1Cache = new NodeCache({
      stdTTL: 300,
      checkperiod: 60,
      useClones: false,
      maxKeys: 10000
    });

    if (redisConfig.nodes.length > 1) {
      this.l2Cache = new Redis.Cluster(
        redisConfig.nodes,
        redisConfig.options
      );
    } else {
      this.l2Cache = new Redis({
        host: redisConfig.nodes[0].host,
        port: redisConfig.nodes[0].port,
        ...redisConfig.options.redisOptions
      });
    }

    this.compressionThreshold = optimization.compression.threshold;
    this.metrics = { hits: 0, misses: 0, l1Hits: 0, l2Hits: 0 };

    this.setupErrorHandlers();
  }

  private setupErrorHandlers(): void {
    this.l2Cache.on('error', (err) => {
      console.error('Redis error:', err);
    });

    this.l2Cache.on('connect', () => {
      console.log('Redis connected successfully');
    });
  }

  async get<T>(key: string): Promise<T | null> {
    const l1Value = this.l1Cache.get<T>(key);
    if (l1Value !== undefined) {
      this.metrics.hits++;
      this.metrics.l1Hits++;
      return l1Value;
    }

    try {
      const l2Value = await this.l2Cache.get(key);
      if (l2Value) {
        this.metrics.hits++;
        this.metrics.l2Hits++;
        
        let parsed: T;
        try {
          const decompressed = await this.decompress(Buffer.from(l2Value, 'base64'));
          parsed = JSON.parse(decompressed.toString());
        } catch {
          parsed = JSON.parse(l2Value);
        }

        this.l1Cache.set(key, parsed);
        return parsed;
      }
    } catch (err) {
      console.error('Cache get error:', err);
    }

    this.metrics.misses++;
    return null;
  }

  async set(key: string, value: any, ttl: number = 300): Promise<void> {
    this.l1Cache.set(key, value, ttl);

    try {
      const serialized = JSON.stringify(value);
      let toStore: string;

      if (serialized.length > this.compressionThreshold) {
        const compressed = await this.compress(Buffer.from(serialized));
        toStore = compressed.toString('base64');
      } else {
        toStore = serialized;
      }

      await this.l2Cache.setex(key, ttl, toStore);
    } catch (err) {
      console.error('Cache set error:', err);
    }
  }

  async del(key: string): Promise<void> {
    this.l1Cache.del(key);
    try {
      await this.l2Cache.del(key);
    } catch (err) {
      console.error('Cache delete error:', err);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keys = await this.l2Cache.keys(pattern);
      if (keys.length > 0) {
        const pipeline = this.l2Cache.pipeline();
        keys.forEach(key => pipeline.del(key));
        await pipeline.exec();

        keys.forEach(key => this.l1Cache.del(key));
      }
    } catch (err) {
      console.error('Cache invalidate pattern error:', err);
    }
  }

  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    const results: (T | null)[] = [];
    const l2Keys: number[] = [];

    for (let i = 0; i < keys.length; i++) {
      const l1Value = this.l1Cache.get<T>(keys[i]);
      if (l1Value !== undefined) {
        results[i] = l1Value;
        this.metrics.l1Hits++;
      } else {
        results[i] = null;
        l2Keys.push(i);
      }
    }

    if (l2Keys.length > 0) {
      try {
        const l2Values = await this.l2Cache.mget(
          l2Keys.map(i => keys[i])
        );

        for (let j = 0; j < l2Keys.length; j++) {
          const idx = l2Keys[j];
          const value = l2Values[j];
          
          if (value) {
            try {
              const decompressed = await this.decompress(Buffer.from(value, 'base64'));
              const parsed = JSON.parse(decompressed.toString());
              results[idx] = parsed;
              this.l1Cache.set(keys[idx], parsed);
              this.metrics.l2Hits++;
            } catch {
              results[idx] = JSON.parse(value);
              this.l1Cache.set(keys[idx], results[idx]!);
              this.metrics.l2Hits++;
            }
          }
        }
      } catch (err) {
        console.error('Cache mget error:', err);
      }
    }

    this.metrics.hits += results.filter(r => r !== null).length;
    this.metrics.misses += results.filter(r => r === null).length;

    return results;
  }

  async mset(entries: Array<{ key: string; value: any; ttl?: number }>): Promise<void> {
    const pipeline = this.l2Cache.pipeline();

    for (const entry of entries) {
      const ttl = entry.ttl || 300;
      this.l1Cache.set(entry.key, entry.value, ttl);

      try {
        const serialized = JSON.stringify(entry.value);
        let toStore: string;

        if (serialized.length > this.compressionThreshold) {
          const compressed = await this.compress(Buffer.from(serialized));
          toStore = compressed.toString('base64');
        } else {
          toStore = serialized;
        }

        pipeline.setex(entry.key, ttl, toStore);
      } catch (err) {
        console.error('Cache mset entry error:', err);
      }
    }

    try {
      await pipeline.exec();
    } catch (err) {
      console.error('Cache mset pipeline error:', err);
    }
  }

  private async compress(data: Buffer): Promise<Buffer> {
    return gzipAsync(data);
  }

  private async decompress(data: Buffer): Promise<Buffer> {
    return gunzipAsync(data);
  }

  getMetrics(): typeof this.metrics & { hitRate: number } {
    const total = this.metrics.hits + this.metrics.misses;
    const hitRate = total > 0 ? (this.metrics.hits / total) * 100 : 0;
    return { ...this.metrics, hitRate };
  }

  resetMetrics(): void {
    this.metrics = { hits: 0, misses: 0, l1Hits: 0, l2Hits: 0 };
  }

  async flushAll(): Promise<void> {
    this.l1Cache.flushAll();
    try {
      await this.l2Cache.flushall();
    } catch (err) {
      console.error('Cache flush error:', err);
    }
  }

  async close(): Promise<void> {
    this.l1Cache.close();
    await this.l2Cache.quit();
  }
}

export default MultiLayerCacheService;
