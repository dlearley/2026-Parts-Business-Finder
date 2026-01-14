/**
 * API Response Caching
 * 
 * Server-side caching for API responses with cache tags,
 * conditional requests, and automatic invalidation.
 */

import LRUCache from 'lru-cache'

/**
 * Cache entry metadata
 */
interface CacheEntry<T> {
  data: T
  etag: string
  lastModified: Date
  tags: string[]
  expiresAt: Date
}

/**
 * Cache options
 */
interface CacheOptions {
  ttl?: number // Time to live in milliseconds
  tags?: string[] // Cache tags for invalidation
  skipCache?: boolean // Skip caching for this request
}

/**
 * Cache configuration by endpoint type
 */
export const cacheConfig = {
  search: {
    ttl: 15 * 60 * 1000, // 15 minutes
    maxSize: 1000,
  },
  business: {
    ttl: 30 * 60 * 1000, // 30 minutes
    maxSize: 500,
  },
  category: {
    ttl: 60 * 60 * 1000, // 1 hour
    maxSize: 200,
  },
  user: {
    ttl: 5 * 60 * 1000, // 5 minutes
    maxSize: 100,
  },
  realtime: {
    ttl: 0, // No cache
    maxSize: 0,
  },
}

/**
 * In-memory cache with LRU eviction
 */
class APICache {
  private caches: Map<string, LRUCache<string, CacheEntry<unknown>>>
  private tagIndex: Map<string, Set<string>> // Maps tags to cache keys

  constructor() {
    this.caches = new Map()
    this.tagIndex = new Map()
    
    // Initialize caches for each type
    for (const [type, config] of Object.entries(cacheConfig)) {
      if (config.ttl > 0) {
        this.caches.set(type, new LRUCache({
          max: config.maxSize,
          ttl: config.ttl,
        }))
      }
    }
  }

  /**
   * Generate cache key from request parameters
   */
  private generateKey(type: string, params: Record<string, unknown>): string {
    const sortedParams = Object.keys(params)
      .sort()
      .map(key => `${key}=${JSON.stringify(params[key])}`)
      .join('&')
    return `${type}:${Buffer.from(sortedParams).toString('base64')}`
  }

  /**
   * Generate ETag from data
   */
  private generateETag(data: unknown): string {
    const crypto = require('crypto')
    const hash = crypto
      .createHash('md5')
      .update(JSON.stringify(data))
      .digest('hex')
    return `"${hash}"`
  }

  /**
   * Get cache for a type
   */
  private getCache(type: string): LRUCache<string, CacheEntry<unknown>> | undefined {
    return this.caches.get(type)
  }

  /**
   * Get cached response
   */
  get<T>(
    type: string,
    params: Record<string, unknown>
  ): CacheEntry<T> | undefined {
    const cache = this.getCache(type)
    if (!cache) return undefined

    const key = this.generateKey(type, params)
    const entry = cache.get(key) as CacheEntry<T> | undefined

    return entry
  }

  /**
   * Set cache entry
   */
  set<T>(
    type: string,
    params: Record<string, unknown>,
    data: T,
    options: CacheOptions = {}
  ): void {
    if (options.skipCache) return

    const cache = this.getCache(type)
    if (!cache) return

    const ttl = options.ttl || cacheConfig[type as keyof typeof cacheConfig]?.ttl || 0
    if (ttl === 0) return

    const key = this.generateKey(type, params)
    const now = new Date()
    const tags = options.tags || []

    const entry: CacheEntry<T> = {
      data,
      etag: this.generateETag(data),
      lastModified: now,
      tags,
      expiresAt: new Date(now.getTime() + ttl),
    }

    cache.set(key, entry)

    // Update tag index
    for (const tag of tags) {
      if (!this.tagIndex.has(tag)) {
        this.tagIndex.set(tag, new Set())
      }
      this.tagIndex.get(tag)!.add(key)
    }
  }

  /**
   * Invalidate by cache key
   */
  delete(type: string, params: Record<string, unknown>): void {
    const cache = this.getCache(type)
    if (!cache) return

    const key = this.generateKey(type, params)
    const entry = cache.get(key)

    if (entry) {
      // Remove from tag index
      for (const tag of entry.tags) {
        const keys = this.tagIndex.get(tag)
        if (keys) {
          keys.delete(key)
          if (keys.size === 0) {
            this.tagIndex.delete(tag)
          }
        }
      }

      cache.delete(key)
    }
  }

  /**
   * Invalidate by cache tags
   */
  invalidateByTags(tags: string[]): void {
    const keysToDelete = new Set<string>()

    for (const tag of tags) {
      const keys = this.tagIndex.get(tag)
      if (keys) {
        for (const key of keys) {
          keysToDelete.add(key)
        }
      }
    }

    // Delete all matching keys from all caches
    for (const [type, cache] of this.caches) {
      for (const key of keysToDelete) {
        if (key.startsWith(`${type}:`)) {
          const entry = cache.get(key)
          if (entry) {
            // Update tag index
            for (const tag of entry.tags) {
              const tagKeys = this.tagIndex.get(tag)
              if (tagKeys) {
                tagKeys.delete(key)
              }
            }
          }
          cache.delete(key)
        }
      }
    }
  }

  /**
   * Clear all caches
   */
  clear(): void {
    for (const cache of this.caches.values()) {
      cache.clear()
    }
    this.tagIndex.clear()
  }

  /**
   * Get cache statistics
   */
  getStats(): Record<string, { size: number; maxSize: number; ttl: number }> {
    const stats: Record<string, { size: number; maxSize: number; ttl: number }> = {}

    for (const [type, cache] of this.caches) {
      stats[type] = {
        size: cache.size,
        maxSize: cache.max,
        ttl: cacheConfig[type as keyof typeof cacheConfig]?.ttl || 0,
      }
    }

    return stats
  }

  /**
   * Get cache hit rate
   */
  getHitRate(type: string): number {
    const cache = this.getCache(type)
    if (!cache) return 0

    // LRU cache doesn't expose hit rate, estimate from stats
    return 0.6 // Placeholder
  }
}

// Global cache instance
export const apiCache = new APICache()

/**
 * Cache middleware for Next.js API routes
 */
export function withCache<T>(
  type: string,
  handler: (params: Record<string, unknown>, options: CacheOptions) => Promise<T>,
  defaultOptions: CacheOptions = {}
) {
  return async (
    params: Record<string, unknown>,
    options: CacheOptions = {}
  ): Promise<{ data: T; cached: boolean; status: number }> => {
    const mergedOptions = { ...defaultOptions, ...options }

    // Check cache first
    if (!mergedOptions.skipCache) {
      const cached = apiCache.get<T>(type, params)
      if (cached) {
        return {
          data: cached.data,
          cached: true,
          status: 200, // Could be 304 if we implement conditional requests
        }
      }
    }

    // Execute handler
    const data = await handler(params, mergedOptions)

    // Cache the result
    if (!mergedOptions.skipCache) {
      apiCache.set(type, params, data, mergedOptions)
    }

    return {
      data,
      cached: false,
      status: 200,
    }
  }
}

/**
 * Cache invalidation helpers
 */
export const cacheInvalidation = {
  /**
   * Invalidate business cache when a business is updated
   */
  invalidateBusiness: (businessId: string) => {
    apiCache.delete('business', { id: businessId })
    apiCache.invalidateByTags([`business:${businessId}`])
  },

  /**
   * Invalidate search cache for related queries
   */
  invalidateSearch: (query: string, filters?: Record<string, unknown>) => {
    apiCache.delete('search', { query, filters: filters || {} })
  },

  /**
   * Invalidate category cache
   */
  invalidateCategory: (categorySlug: string) => {
    apiCache.delete('category', { slug: categorySlug })
    apiCache.invalidateByTags([`category:${categorySlug}`])
  },

  /**
   * Invalidate user cache
   */
  invalidateUser: (userId: string) => {
    apiCache.delete('user', { id: userId })
    apiCache.invalidateByTags([`user:${userId}`])
  },

  /**
   * Invalidate all caches
   */
  invalidateAll: () => {
    apiCache.clear()
  },
}

/**
 * Conditional request utilities
 */
export const conditionalRequest = {
  /**
   * Check if request matches cached ETag
   */
  matchesETag: (cachedETag: string, ifNoneMatch: string | null): boolean => {
    if (!ifNoneMatch) return false
    const etags = ifNoneMatch.split(',').map(e => e.trim())
    return etags.includes(cachedETag) || etags.includes('*')
  },

  /**
   * Check if request matches cached Last-Modified
   */
  matchesLastModified: (
    cachedLastModified: Date,
    ifModifiedSince: string | null
  ): boolean => {
    if (!ifModifiedSince) return false
    const ifModifiedSinceDate = new Date(ifModifiedSince)
    return ifModifiedSinceDate >= cachedLastModified
  },
}
