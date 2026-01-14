/**
 * HTTP Caching Headers
 * 
 * Generates and manages caching headers for different types of content.
 * Implements ETag, Cache-Control, Last-Modified, and Expires headers.
 */

/**
 * Cache directive configuration
 */
export interface CacheConfig {
  maxAge?: number
  sMaxAge?: number
  staleWhileRevalidate?: number
  staleIfError?: number
  public?: boolean
  private?: boolean
  mustRevalidate?: boolean
  proxyRevalidate?: boolean
  noCache?: boolean
  noStore?: boolean
  immutable?: boolean
}

/**
 * Content type configurations
 */
export const cacheConfigs: Record<string, CacheConfig> => {
  // Static assets with content hash - cache for 1 year
  'static': {
    maxAge: 31536000, // 1 year
    public: true,
    immutable: true,
  },

  // Images and media - cache for 1 year
  'image': {
    maxAge: 31536000,
    public: true,
    immutable: true,
  },

  // Fonts - cache for 1 year
  'font': {
    maxAge: 31536000,
    public: true,
    immutable: true,
  },

  // CSS/JS with hash - cache for 1 year
  'script': {
    maxAge: 31536000,
    public: true,
    immutable: true,
  },

  // API responses - vary by type
  'api-search': {
    maxAge: 900, // 15 minutes
    sMaxAge: 900,
    staleWhileRevalidate: 300, // 5 minutes
    public: true,
  },

  'api-business': {
    maxAge: 1800, // 30 minutes
    sMaxAge: 1800,
    staleWhileRevalidate: 600, // 10 minutes
    public: true,
  },

  'api-category': {
    maxAge: 3600, // 1 hour
    sMaxAge: 3600,
    staleWhileRevalidate: 1200, // 20 minutes
    public: true,
  },

  'api-user': {
    maxAge: 300, // 5 minutes
    private: true,
    mustRevalidate: true,
  },

  // HTML pages - no cache with ISR
  'html': {
    maxAge: 0,
    mustRevalidate: true,
  },

  // JSON-LD structured data
  'json-ld': {
    maxAge: 86400, // 1 day
    public: true,
  },
}

/**
 * Generate Cache-Control header
 */
export function generateCacheControl(config: CacheConfig): string {
  const directives: string[] = []

  if (config.public) directives.push('public')
  if (config.private) directives.push('private')
  if (config.noCache) directives.push('no-cache')
  if (config.noStore) directives.push('no-store')
  if (config.mustRevalidate) directives.push('must-revalidate')
  if (config.proxyRevalidate) directives.push('proxy-revalidate')
  if (config.immutable) directives.push('immutable')
  if (config.maxAge !== undefined) directives.push(`max-age=${config.maxAge}`)
  if (config.sMaxAge !== undefined) directives.push(`s-maxage=${config.sMaxAge}`)
  if (config.staleWhileRevalidate !== undefined) {
    directives.push(`stale-while-revalidate=${config.staleWhileRevalidate}`)
  }
  if (config.staleIfError !== undefined) {
    directives.push(`stale-if-error=${config.staleIfError}`)
  }

  return directives.join(', ')
}

/**
 * Generate ETag for content versioning
 */
export function generateETag(content: string | Buffer): string {
  const crypto = require('crypto')
  const hash = crypto
    .createHash('md5')
    .update(content)
    .digest('hex')
  return `"${hash}"`
}

/**
 * Generate Last-Modified header from date
 */
export function generateLastModified(date: Date): string {
  return date.toUTCString()
}

/**
 * Generate Expires header
 */
export function generateExpires(seconds: number): string {
  const date = new Date(Date.now() + seconds * 1000)
  return date.toUTCString()
}

/**
 * Generate Vary header for cache key variations
 */
export function generateVary(headers: string[]): string {
  return headers.join(', ')
}

/**
 * Get cache headers for a content type
 */
export function getCacheHeaders(
  contentType: string,
  etag?: string,
  lastModified?: Date
): Record<string, string> {
  const config = cacheConfigs[contentType] || cacheConfigs.html
  const headers: Record<string, string> = {}

  headers['Cache-Control'] = generateCacheControl(config)

  if (etag) {
    headers['ETag'] = etag
  }

  if (lastModified) {
    headers['Last-Modified'] = generateLastModified(lastModified)
  }

  // Add Expires header for backward compatibility
  if (config.maxAge && config.maxAge > 0) {
    headers['Expires'] = generateExpires(config.maxAge)
  }

  // Vary by encoding for compression
  headers['Vary'] = generateVary(['Accept-Encoding'])

  return headers
}

/**
 * Check if conditional request headers match
 */
export function checkConditionalRequest(
  etag: string,
  ifNoneMatch?: string | null,
  ifModifiedSince?: string | null,
  lastModified?: Date
): boolean {
  // Check ETag match
  if (ifNoneMatch && etag) {
    const etags = ifNoneMatch.split(',').map(e => e.trim())
    if (etags.includes(etag) || etags.includes('*')) {
      return true
    }
  }

  // Check Last-Modified match
  if (ifModifiedSince && lastModified) {
    const ifModifiedSinceDate = new Date(ifModifiedSince)
    if (ifModifiedSinceDate >= lastModified) {
      return true
    }
  }

  return false
}

/**
 * Middleware to add cache headers to responses
 */
export function addCacheHeaders(
  contentType: string,
  headers: Headers
): void {
  const cacheHeaders = getCacheHeaders(contentType)
  for (const [key, value] of Object.entries(cacheHeaders)) {
    headers.set(key, value)
  }
}

/**
 * Get cache config by file extension
 */
export function getCacheConfigByExtension(
  extension: string
): CacheConfig | undefined {
  const ext = extension.toLowerCase()
  
  if (['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg'].includes(ext)) {
    return cacheConfigs.image
  }
  
  if (['woff2', 'woff', 'ttf', 'otf'].includes(ext)) {
    return cacheConfigs.font
  }
  
  if (['js', 'css', 'mjs'].includes(ext)) {
    return cacheConfigs.script
  }
  
  return undefined
}

/**
 * Cache duration presets (in seconds)
 */
export const cacheDurations = {
  minute: 60,
  '5minutes': 300,
  '15minutes': 900,
  '30minutes': 1800,
  hour: 3600,
  '6hours': 21600,
  day: 86400,
  week: 604800,
  month: 2592000,
  year: 31536000,
}
