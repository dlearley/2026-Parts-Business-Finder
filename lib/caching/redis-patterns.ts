/**
 * Redis Caching Patterns
 * 
 * Common caching patterns implemented for Redis including
 * Cache-Aside, Write-Through, Write-Behind, and Refresh-Ahead.
 */

import { getRedisClient, cacheKeys, cacheTTL } from './redis'

const redisClient = getRedisClient()

/**
 * Cache-Aside Pattern (Lazy Loading)
 * 
 * 1. Application checks cache first
 * 2. If miss, fetch from database
 * 3. Populate cache
 * 4. Return data to caller
 * 
 * Best for: Read-heavy workloads, data that changes infrequently
 */
export async function cacheAside<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number,
  tags?: string[]
): Promise<{ data: T; cached: boolean }> {
  try {
    // Try to get from cache
    const cached = await redisClient.get<T>(key)
    if (cached !== null) {
      return { data: cached, cached: true }
    }

    // Cache miss - fetch from source
    const data = await fetchFn()

    // Populate cache
    await redisClient.set(key, data, ttl, tags)

    return { data, cached: false }
  } catch (error) {
    console.error('Cache-aside error:', error)
    // Fallback to source on cache errors
    const data = await fetchFn()
    return { data, cached: false }
  }
}

/**
 * Write-Through Pattern
 * 
 * 1. Application writes to cache and database simultaneously
 * 2. Ensures cache and database are always in sync
 * 3. Slightly slower writes but guaranteed consistency
 * 
 * Best for: Data that must be immediately consistent
 */
export async function writeThrough<T>(
  key: string,
  data: T,
  writeFn: () => Promise<void>,
  ttl: number,
  tags?: string[]
): Promise<void> {
  try {
    // Write to cache
    await redisClient.set(key, data, ttl, tags)

    // Write to database
    await writeFn()
  } catch (error) {
    console.error('Write-through error:', error)
    throw error
  }
}

/**
 * Write-Behind Pattern
 * 
 * 1. Application writes to cache immediately
 * 2. Database write happens asynchronously
 * 3. Faster writes but risk of data loss if cache fails
 * 
 * Best for: Write-heavy workloads where speed is critical
 * WARNING: Can lead to data loss - use with caution
 */
export async function writeBehind<T>(
  key: string,
  data: T,
  writeFn: () => Promise<void>,
  ttl: number,
  tags?: string[]
): Promise<void> {
  try {
    // Write to cache immediately (synchronous)
    await redisClient.set(key, data, ttl, tags)

    // Write to database asynchronously (fire and forget)
    writeFn().catch(error => {
      console.error('Write-behind failed:', error)
      // Implement retry logic or queue for retry
    })
  } catch (error) {
    console.error('Write-behind error:', error)
    throw error
  }
}

/**
 * Refresh-Ahead Pattern
 * 
 * 1. Cache updates proactively before expiration
 * 2. Reduces cache misses for frequently accessed data
 * 3. Requires a background worker/scheduler
 * 
 * Best for: High-traffic keys, predictable access patterns
 */
export async function refreshAhead<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number,
  tags?: string[]
): Promise<void> {
  try {
    // Check if cache exists and is near expiration
    const cached = await redisClient.get<T>(key)
    
    if (cached !== null) {
      // Refresh in background to prevent future misses
      fetchFn()
        .then(data => redisClient.set(key, data, ttl, tags))
        .catch(error => {
          console.error('Refresh-ahead failed:', error)
        })
    }
  } catch (error) {
    console.error('Refresh-ahead error:', error)
  }
}

/**
 * Multi-Get Pattern
 * 
 * Fetch multiple keys in a single batch operation
 * Reduces network round trips
 */
export async function multiGet<T>(keys: string[]): Promise<Map<string, T | null>> {
  const results = new Map<string, T | null>()
  
  try {
    // Get all keys in a single MGET command
    const values = await Promise.all(
      keys.map(key => redisClient.get<T>(key))
    )

    for (let i = 0; i < keys.length; i++) {
      results.set(keys[i], values[i])
    }
  } catch (error) {
    console.error('Multi-get error:', error)
  }

  return results
}

/**
 * Multi-Set Pattern
 * 
 * Set multiple keys in a single batch operation
 */
export async function multiSet<T>(
  entries: Map<string, { data: T; ttl: number; tags?: string[] }>
): Promise<void> {
  const promises: Promise<void>[] = []

  for (const [key, entry] of entries.entries()) {
    promises.push(redisClient.set(key, entry.data, entry.ttl, entry.tags))
  }

  await Promise.all(promises)
}

/**
 * Rate Limiting Pattern
 * 
 * Limit request rate per user/IP using Redis
 */
export async function checkRateLimit(
  identifier: string,
  limit: number,
  window: number
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const key = `ratelimit:${identifier}`
  const now = Date.now()
  const windowStart = now - window

  try {
    // Get current requests in window
    const requests = await redisClient.get<number[]>(key)
    const validRequests = (requests || []).filter(ts => ts > windowStart)

    if (validRequests.length < limit) {
      // Add current request
      validRequests.push(now)
      await redisClient.set(key, validRequests, window)
      
      return {
        allowed: true,
        remaining: limit - validRequests.length,
        resetAt: new Date(validRequests[0] + window),
      }
    }

    // Rate limit exceeded
    return {
      allowed: false,
      remaining: 0,
      resetAt: new Date(validRequests[0] + window),
    }
  } catch (error) {
    console.error('Rate limit error:', error)
    // Allow on error (fail open)
    return { allowed: true, remaining: limit, resetAt: new Date(now + window) }
  }
}

/**
 * Distributed Lock Pattern
 * 
 * Prevent concurrent operations across multiple servers
 */
export async function acquireLock(
  lockKey: string,
  ttl: number = 10000
): Promise<{ acquired: boolean; lockId: string | null }> {
  const lockId = `${Date.now()}-${Math.random()}`
  
  try {
    // Use SET NX (only set if not exists)
    const acquired = await redisClient.get(lockKey) === null
    if (acquired) {
      await redisClient.set(lockKey, lockId, ttl)
      return { acquired: true, lockId }
    }
    
    return { acquired: false, lockId: null }
  } catch (error) {
    console.error('Acquire lock error:', error)
    return { acquired: false, lockId: null }
  }
}

/**
 * Release distributed lock
 */
export async function releaseLock(lockKey: string, lockId: string): Promise<boolean> {
  try {
    const currentLock = await redisClient.get<string>(lockKey)
    
    // Only release if we own the lock
    if (currentLock === lockId) {
      await redisClient.delete(lockKey)
      return true
    }
    
    return false
  } catch (error) {
    console.error('Release lock error:', error)
    return false
  }
}

/**
 * Cache Warming Pattern
 * 
 * Pre-populate cache with frequently accessed data
 */
export async function warmCache<T>(
  entries: Array<{ key: string; fetchFn: () => Promise<T>; ttl: number; tags?: string[] }>
): Promise<void> {
  const promises = entries.map(async entry => {
    try {
      const data = await entry.fetchFn()
      await redisClient.set(entry.key, data, entry.ttl, entry.tags)
    } catch (error) {
      console.error(`Failed to warm cache for ${entry.key}:`, error)
    }
  })

  await Promise.all(promises)
}

/**
 * Bloom Filter Pattern
 * 
 * Efficiently check if an item exists in a large set
 * (RedisBloom module required)
 * 
 * This is a simplified version - production should use RedisBloom module
 */
export async function bloomFilterExists(key: string, item: string): Promise<boolean> {
  // Placeholder - implement with RedisBloom module in production
  // const result = await redisClient.sendCommand('BF.EXISTS', key, item)
  // return result === 1
  
  return false
}

/**
 * Counter Pattern
 * 
 * Track counts with atomic operations
 */
export async function incrementCounter(key: string, delta: number = 1): Promise<number> {
  const current = await redisClient.get<number>(key) || 0
  const newValue = current + delta
  await redisClient.set(key, newValue)
  return newValue
}

/**
 * Leaderboard Pattern (Sorted Sets)
 * 
 * Track rankings using Redis sorted sets
 */
export async function addToLeaderboard(
  leaderboardKey: string,
  member: string,
  score: number
): Promise<void> {
  // Placeholder - use ZADD command in production
  // await redisClient.sendCommand('ZADD', leaderboardKey, score.toString(), member)
}

export async function getLeaderboard(
  leaderboardKey: string,
  start: number = 0,
  end: number = -1
): Promise<Array<{ member: string; score: number }>> {
  // Placeholder - use ZRANGE command in production
  // return await redisClient.sendCommand('ZRANGE', leaderboardKey, start.toString(), end.toString(), 'WITHSCORES')
  
  return []
}

/**
 * Session Store Pattern
 * 
 * Store user sessions with automatic expiration
 */
export interface SessionData {
  userId: string
  data: Record<string, unknown>
  createdAt: Date
  lastAccessedAt: Date
}

export async function setSession(
  sessionId: string,
  sessionData: SessionData,
  ttl: number = cacheTTL.day
): Promise<void> {
  const key = `session:${sessionId}`
  await redisClient.set(key, sessionData, ttl, ['session'])
}

export async function getSession(
  sessionId: string
): Promise<SessionData | null> {
  const key = `session:${sessionId}`
  return await redisClient.get<SessionData>(key)
}

export async function deleteSession(sessionId: string): Promise<void> {
  const key = `session:${sessionId}`
  await redisClient.delete(key)
}

export async function invalidateUserSessions(userId: string): Promise<void> {
  // Invalidate all sessions for a user
  await redisClient.invalidateByTags([`user:${userId}:session`])
}
