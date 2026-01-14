/**
 * Cache effectiveness tests
 * 
 * Tests cache behavior, hit rates, and invalidation
 */

import { apiCache, withCache } from '@/lib/caching/api-cache'
import { cache as localStorageCache } from '@/lib/caching/local-storage'

describe('API Cache', () => {
  beforeEach(() => {
    // Clear cache before each test
    apiCache.clear()
  })

  describe('Cache Set/Get', () => {
    it('should store and retrieve data', () => {
      const testData = { id: 1, name: 'Test Business' }
      const params = { id: 1 }

      apiCache.set('business', params, testData, { ttl: 60000 })
      
      const cached = apiCache.get('business', params)
      expect(cached).toBeDefined()
      expect(cached?.data).toEqual(testData)
    })

    it('should return undefined for non-existent keys', () => {
      const cached = apiCache.get('business', { id: 999 })
      expect(cached).toBeUndefined()
    })
  })

  describe('Cache Tags', () => {
    it('should support tag-based invalidation', () => {
      const testData1 = { id: 1, name: 'Business 1' }
      const testData2 = { id: 2, name: 'Business 2' }

      apiCache.set('business', { id: 1 }, testData1, {
        tags: ['business:1', 'category:auto'],
      })
      apiCache.set('business', { id: 2 }, testData2, {
        tags: ['business:2', 'category:truck'],
      })

      // Invalidate by category tag
      apiCache.invalidateByTags(['category:auto'])

      expect(apiCache.get('business', { id: 1 })).toBeUndefined()
      expect(apiCache.get('business', { id: 2 })).toBeDefined()
    })
  })

  describe('Cache Expiration', () => {
    it('should expire entries after TTL', (done) => {
      const testData = { id: 1, name: 'Test Business' }
      const shortTTL = 100 // 100ms

      apiCache.set('business', { id: 1 }, testData, { ttl: shortTTL })

      setTimeout(() => {
        const cached = apiCache.get('business', { id: 1 })
        expect(cached).toBeUndefined()
        done()
      }, shortTTL + 50)
    })
  })

  describe('Cache Statistics', () => {
    it('should return cache statistics', () => {
      const testData = { id: 1, name: 'Test Business' }

      apiCache.set('business', { id: 1 }, testData, { ttl: 60000 })
      apiCache.set('business', { id: 2 }, testData, { ttl: 60000 })

      const stats = apiCache.getStats()
      
      expect(stats.business).toBeDefined()
      expect(stats.business?.size).toBe(2)
    })
  })
})

describe('Local Storage Cache', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('Cache Set/Get', () => {
    it('should store and retrieve data', () => {
      const testData = { id: 1, name: 'Test Business' }

      localStorageCache.set('test-key', testData, 60000)
      const cached = localStorageCache.get('test-key')

      expect(cached).toEqual(testData)
    })

    it('should return null for expired entries', (done) => {
      const testData = { id: 1, name: 'Test Business' }
      const shortTTL = 100

      localStorageCache.set('test-key', testData, shortTTL)

      setTimeout(() => {
        const cached = localStorageCache.get('test-key')
        expect(cached).toBeNull()
        done()
      }, shortTTL + 50)
    })
  })

  describe('Cache Statistics', () => {
    it('should track hits and misses', () => {
      const testData = { id: 1, name: 'Test Business' }

      localStorageCache.set('test-key', testData, 60000)
      localStorageCache.get('test-key') // hit
      localStorageCache.get('non-existent') // miss

      const stats = localStorageCache.getStats()

      expect(stats.hits).toBe(1)
      expect(stats.misses).toBe(1)
    })

    it('should calculate hit rate', () => {
      const testData = { id: 1, name: 'Test Business' }

      localStorageCache.set('test-key', testData, 60000)
      localStorageCache.get('test-key') // hit
      localStorageCache.get('test-key') // hit
      localStorageCache.get('non-existent') // miss

      const hitRate = localStorageCache.getHitRate()

      expect(hitRate).toBeCloseTo(0.667, 2)
    })
  })
})

describe('Cache withCache Helper', () => {
  let mockHandler: jest.Mock

  beforeEach(() => {
    mockHandler = jest.fn().mockResolvedValue({ data: 'test' })
    apiCache.clear()
  })

  it('should return cached data on hit', async () => {
    const testData = { data: 'cached' }
    const params = { id: 1 }

    apiCache.set('test', params, testData)

    const result = await withCache('test', mockHandler)(params)

    expect(result.cached).toBe(true)
    expect(result.data).toEqual(testData)
    expect(mockHandler).not.toHaveBeenCalled()
  })

  it('should fetch and cache on miss', async () => {
    const params = { id: 1 }

    const result = await withCache('test', mockHandler)(params)

    expect(result.cached).toBe(false)
    expect(result.data).toEqual({ data: 'test' })
    expect(mockHandler).toHaveBeenCalledTimes(1)

    // Verify it was cached
    const cached = apiCache.get('test', params)
    expect(cached?.data).toEqual({ data: 'test' })
  })

  it('should skip cache when requested', async () => {
    const params = { id: 1 }

    const result = await withCache('test', mockHandler)(params, {
      skipCache: true,
    })

    expect(result.cached).toBe(false)
    expect(mockHandler).toHaveBeenCalledTimes(1)

    // Verify it was NOT cached
    const cached = apiCache.get('test', params)
    expect(cached).toBeUndefined()
  })
})
