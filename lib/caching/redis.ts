/**
 * Redis Caching
 * 
 * Redis-based caching for production environments with connection pooling,
 * automatic reconnection, and common caching patterns.
 * 
 * NOTE: This is optional and intended for production deployments.
 * For development, the in-memory cache in api-cache.ts is used.
 */

/**
 * Redis client configuration
 */
export interface RedisConfig {
  host: string
  port: number
  password?: string
  db?: number
  keyPrefix?: string
  maxRetriesPerRequest?: number
  retryDelayOnFailover?: number
  enableReadyCheck?: boolean
  lazyConnect?: boolean
}

/**
 * Cache entry with metadata
 */
interface RedisCacheEntry<T> {
  data: T
  tags?: string[]
  version?: string
}

/**
 * Default Redis configuration
 */
const defaultConfig: Partial<RedisConfig> = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0', 10),
  keyPrefix: 'pbf:',
  maxRetriesPerRequest: 3,
  retryDelayOnFailover: 100,
  enableReadyCheck: true,
  lazyConnect: true,
}

/**
 * Redis Client Manager
 * Handles connection, reconnection, and error recovery
 */
class RedisClient {
  private client: any // Redis client type
  private isConnected: boolean = false
  private isConnecting: boolean = false
  private connectionPromise: Promise<void> | null = null

  constructor(private config: RedisConfig) {}

  /**
   * Connect to Redis
   */
  async connect(): Promise<void> {
    if (this.isConnected) return Promise.resolve()
    if (this.isConnecting) return this.connectionPromise!

    this.isConnecting = true
    this.connectionPromise = this.performConnect()

    try {
      await this.connectionPromise
    } finally {
      this.isConnecting = false
      this.connectionPromise = null
    }
  }

  /**
   * Perform actual connection
   */
  private async performConnect(): Promise<void> {
    try {
      // Import redis only when needed (optional dependency)
      const { createClient } = await import('redis')
      
      this.client = createClient({
        socket: {
          host: this.config.host,
          port: this.config.port,
          reconnectStrategy: (retries: number) => {
            if (retries > 10) {
              return new Error('Too many reconnect attempts')
            }
            return Math.min(retries * 100, 3000)
          },
        },
        password: this.config.password,
        database: this.config.db,
      })

      this.client.on('error', (err: Error) => {
        console.error('Redis client error:', err)
        this.isConnected = false
      })

      this.client.on('connect', () => {
        console.log('Redis client connected')
        this.isConnected = true
      })

      this.client.on('disconnect', () => {
        console.log('Redis client disconnected')
        this.isConnected = false
      })

      await this.client.connect()
    } catch (error) {
      console.error('Failed to connect to Redis:', error)
      this.isConnected = false
      throw error
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.client && this.isConnected) {
      await this.client.quit()
      this.isConnected = false
    }
  }

  /**
   * Get value from Redis
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.isConnected) await this.connect()

    const fullKey = `${this.config.keyPrefix}${key}`
    const value = await this.client.get(fullKey)
    
    if (!value) return null

    try {
      const entry = JSON.parse(value) as RedisCacheEntry<T>
      return entry.data
    } catch (error) {
      console.error('Failed to parse Redis value:', error)
      return null
    }
  }

  /**
   * Set value in Redis with TTL
   */
  async set<T>(
    key: string,
    data: T,
    ttl?: number,
    tags?: string[]
  ): Promise<void> {
    if (!this.isConnected) await this.connect()

    const entry: RedisCacheEntry<T> = {
      data,
      tags,
    }

    const fullKey = `${this.config.keyPrefix}${key}`
    const serialized = JSON.stringify(entry)

    if (ttl) {
      await this.client.setEx(fullKey, Math.floor(ttl / 1000), serialized)
    } else {
      await this.client.set(fullKey, serialized)
    }

    // Store tag-to-key mapping for invalidation
    if (tags && tags.length > 0) {
      for (const tag of tags) {
        const tagKey = `${this.config.keyPrefix}tag:${tag}`
        await this.client.sAdd(tagKey, fullKey)
        await this.client.expire(tagKey, 86400) // Tag index expires in 24 hours
      }
    }
  }

  /**
   * Delete value from Redis
   */
  async delete(key: string): Promise<void> {
    if (!this.isConnected) await this.connect()

    const fullKey = `${this.config.keyPrefix}${key}`
    
    // Remove from tag indexes
    const entry = await this.get<any>(key)
    if (entry?.tags) {
      for (const tag of entry.tags) {
        const tagKey = `${this.config.keyPrefix}tag:${tag}`
        await this.client.sRem(tagKey, fullKey)
      }
    }

    await this.client.del(fullKey)
  }

  /**
   * Invalidate all keys with given tags
   */
  async invalidateByTags(tags: string[]): Promise<void> {
    if (!this.isConnected) await this.connect()

    for (const tag of tags) {
      const tagKey = `${this.config.keyPrefix}tag:${tag}`
      const keys = await this.client.sMembers(tagKey)
      
      if (keys.length > 0) {
        await this.client.del(...keys)
      }
      
      await this.client.del(tagKey)
    }
  }

  /**
   * Clear all keys with prefix
   */
  async clear(): Promise<void> {
    if (!this.isConnected) await this.connect()

    const pattern = `${this.config.keyPrefix}*`
    const keys = await this.client.keys(pattern)
    
    if (keys.length > 0) {
      await this.client.del(...keys)
    }
  }

  /**
   * Check if Redis is connected
   */
  isReady(): boolean {
    return this.isConnected
  }
}

/**
 * Cache-Aside Pattern
 * Check cache first, fetch from source if miss, then populate cache
 */
export async function cacheAside<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number,
  redisClient: RedisClient,
  tags?: string[]
): Promise<T> {
  // Try cache first
  const cached = await redisClient.get<T>(key)
  if (cached !== null) {
    return cached
  }

  // Cache miss - fetch from source
  const data = await fetchFn()

  // Populate cache
  await redisClient.set(key, data, ttl, tags)

  return data
}

/**
 * Write-Through Pattern
 * Write to cache and source simultaneously
 */
export async function writeThrough<T>(
  key: string,
  data: T,
  writeFn: () => Promise<void>,
  ttl: number,
  redisClient: RedisClient,
  tags?: string[]
): Promise<void> {
  // Write to cache
  await redisClient.set(key, data, ttl, tags)

  // Write to source
  await writeFn()
}

/**
 * Write-Behind Pattern
 * Write to cache first, source asynchronously
 * Use with caution - can lead to data loss
 */
export async function writeBehind<T>(
  key: string,
  data: T,
  writeFn: () => Promise<void>,
  ttl: number,
  redisClient: RedisClient,
  tags?: string[]
): Promise<void> {
  // Write to cache immediately
  await redisClient.set(key, data, ttl, tags)

  // Write to source asynchronously (fire and forget)
  writeFn().catch(error => {
    console.error('Write-behind failed:', error)
  })
}

/**
 * Get Redis client instance
 */
let redisClientInstance: RedisClient | null = null

export function getRedisClient(config?: Partial<RedisConfig>): RedisClient {
  if (!redisClientInstance) {
    redisClientInstance = new RedisClient({
      ...defaultConfig,
      ...config,
    } as RedisConfig)
  }
  return redisClientInstance
}

/**
 * Cache key generator
 */
export const cacheKeys = {
  business: (id: string, version: string = 'v1') => `business:${id}:${version}`,
  user: (id: string, version: string = 'v1') => `user:${id}:${version}`,
  category: (slug: string) => `category:${slug}`,
  search: (query: string, page: number) => `search:${Buffer.from(query).toString('base64')}:${page}`,
  api: (endpoint: string, params: Record<string, unknown>) => 
    `api:${endpoint}:${Buffer.from(JSON.stringify(params)).toString('base64')}`,
}

/**
 * TTL presets (in milliseconds)
 */
export const cacheTTL = {
  minute: 60 * 1000,
  '5minutes': 5 * 60 * 1000,
  '15minutes': 15 * 60 * 1000,
  '30minutes': 30 * 60 * 1000,
  hour: 60 * 60 * 1000,
  '6hours': 6 * 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
}
