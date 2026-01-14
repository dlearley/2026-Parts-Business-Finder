/**
 * Local Storage Cache
 * 
 * Manages browser local storage for caching user preferences,
 * search history, and API responses.
 */

/**
 * Cache entry with TTL
 */
interface CacheEntry<T> {
  data: T
  timestamp: number
  ttl: number // Time to live in milliseconds
}

/**
 * Cache statistics
 */
interface CacheStats {
  hits: number
  misses: number
  size: number
}

/**
 * Local Storage Cache Manager
 */
export class LocalStorageCache {
  private readonly prefix: string
  private readonly maxSize: number // Max size in bytes
  private stats: CacheStats

  constructor(prefix: string = 'cache', maxSize: number = 5 * 1024 * 1024) {
    this.prefix = prefix
    this.maxSize = maxSize
    this.stats = this.loadStats()
  }

  /**
   * Get cache key with prefix
   */
  private getKey(key: string): string {
    return `${this.prefix}:${key}`
  }

  /**
   * Serialize and store data
   */
  private setItem<T>(key: string, entry: CacheEntry<T>): boolean {
    try {
      const serialized = JSON.stringify(entry)
      
      // Check size limit
      if (this.getStorageSize() + serialized.length > this.maxSize) {
        this.evictOldEntries()
      }

      localStorage.setItem(this.getKey(key), serialized)
      return true
    } catch (error) {
      console.error('Failed to store in cache:', error)
      return false
    }
  }

  /**
   * Retrieve and deserialize data
   */
  private getItem<T>(key: string): CacheEntry<T> | null {
    try {
      const serialized = localStorage.getItem(this.getKey(key))
      if (!serialized) return null

      const entry = JSON.parse(serialized) as CacheEntry<T>
      
      // Check if expired
      if (Date.now() - entry.timestamp > entry.ttl) {
        this.remove(key)
        return null
      }

      return entry
    } catch (error) {
      console.error('Failed to retrieve from cache:', error)
      return null
    }
  }

  /**
   * Get current storage size in bytes
   */
  private getStorageSize(): number {
    let size = 0
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.prefix)) {
        size += (localStorage.getItem(key) || '').length
      }
    }
    return size
  }

  /**
   * Evict oldest entries to free up space
   */
  private evictOldEntries(): void {
    const entries: { key: string; timestamp: number }[] = []

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.prefix)) {
        try {
          const entry = JSON.parse(localStorage.getItem(key) || '{}') as CacheEntry<unknown>
          entries.push({ key: key.substring(this.prefix.length + 1), timestamp: entry.timestamp })
        } catch {}
      }
    }

    // Sort by timestamp (oldest first)
    entries.sort((a, b) => a.timestamp - b.timestamp)

    // Remove 20% of oldest entries
    const toRemove = Math.max(1, Math.floor(entries.length * 0.2))
    for (let i = 0; i < toRemove; i++) {
      this.remove(entries[i].key)
    }
  }

  /**
   * Get value from cache
   */
  get<T>(key: string): T | null {
    const entry = this.getItem<T>(key)
    
    if (entry) {
      this.stats.hits++
      this.saveStats()
      return entry.data
    } else {
      this.stats.misses++
      this.saveStats()
      return null
    }
  }

  /**
   * Set value in cache with TTL
   */
  set<T>(key: string, data: T, ttl: number = 300000): boolean {
    // Default TTL: 5 minutes
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl,
    }
    
    return this.setItem(key, entry)
  }

  /**
   * Remove value from cache
   */
  remove(key: string): void {
    localStorage.removeItem(this.getKey(key))
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    const keysToRemove: string[] = []
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.prefix)) {
        keysToRemove.push(key)
      }
    }

    keysToRemove.forEach(key => localStorage.removeItem(key))
    
    this.stats = { hits: 0, misses: 0, size: 0 }
    this.saveStats()
  }

  /**
   * Check if key exists and is not expired
   */
  has(key: string): boolean {
    return this.getItem(key) !== null
  }

  /**
   * Get all keys
   */
  keys(): string[] {
    const keys: string[] = []
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(this.prefix)) {
        keys.push(key.substring(this.prefix.length + 1))
      }
    }

    return keys
  }

  /**
   * Load cache statistics
   */
  private loadStats(): CacheStats {
    try {
      const stats = localStorage.getItem(`${this.prefix}:stats`)
      return stats ? JSON.parse(stats) : { hits: 0, misses: 0, size: 0 }
    } catch {
      return { hits: 0, misses: 0, size: 0 }
    }
  }

  /**
   * Save cache statistics
   */
  private saveStats(): void {
    try {
      this.stats.size = this.getStorageSize()
      localStorage.setItem(`${this.prefix}:stats`, JSON.stringify(this.stats))
    } catch (error) {
      console.error('Failed to save stats:', error)
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    this.stats.size = this.getStorageSize()
    return { ...this.stats }
  }

  /**
   * Get cache hit rate
   */
  getHitRate(): number {
    const total = this.stats.hits + this.stats.misses
    return total > 0 ? this.stats.hits / total : 0
  }
}

// Default cache instance
export const cache = new LocalStorageCache('pbf', 5 * 1024 * 1024)

/**
 * User preferences cache helpers
 */
export const userPreferencesCache = {
  setTheme: (theme: 'light' | 'dark') => {
    cache.set('preferences:theme', theme, 365 * 24 * 60 * 60 * 1000) // 1 year
  },
  
  getTheme: (): 'light' | 'dark' | null => {
    return cache.get('preferences:theme') || 'light'
  },
  
  setLanguage: (language: string) => {
    cache.set('preferences:language', language, 365 * 24 * 60 * 60 * 1000)
  },
  
  getLanguage: (): string => {
    return cache.get('preferences:language') || 'en'
  },
  
  clear: () => {
    cache.remove('preferences:theme')
    cache.remove('preferences:language')
  },
}

/**
 * Search history cache helpers
 */
export const searchHistoryCache = {
  MAX_HISTORY: 10,
  
  addSearch: (query: string, filters?: Record<string, unknown>) => {
    const history = searchHistoryCache.getHistory() || []
    const newEntry = { query, filters, timestamp: Date.now() }
    
    // Remove duplicate searches
    const filtered = history.filter(h => h.query !== query)
    
    // Add new search to the beginning
    const updated = [newEntry, ...filtered].slice(0, searchHistoryCache.MAX_HISTORY)
    
    cache.set('search:history', updated, 30 * 24 * 60 * 60 * 1000) // 30 days
  },
  
  getHistory: () => {
    return cache.get<Array<{ query: string; filters?: Record<string, unknown>; timestamp: number }>>('search:history')
  },
  
  clear: () => {
    cache.remove('search:history')
  },
}

/**
 * API response cache helpers
 */
export const apiCache = {
  set: (endpoint: string, params: Record<string, unknown>, data: unknown, ttl: number = 300000) => {
    const key = `api:${endpoint}:${JSON.stringify(params)}`
    return cache.set(key, data, ttl)
  },
  
  get: <T>(endpoint: string, params: Record<string, unknown>): T | null => {
    const key = `api:${endpoint}:${JSON.stringify(params)}`
    return cache.get<T>(key)
  },
  
  invalidate: (endpoint: string) => {
    const keys = cache.keys()
    const apiKeys = keys.filter(k => k.startsWith(`api:${endpoint}`))
    apiKeys.forEach(key => cache.remove(key))
  },
  
  clear: () => {
    const keys = cache.keys()
    const apiKeys = keys.filter(k => k.startsWith('api:'))
    apiKeys.forEach(key => cache.remove(key))
  },
}
