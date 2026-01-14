/**
 * Database Query Optimization
 * 
 * Guidelines and utilities for optimizing database queries,
 * preventing N+1 problems, and implementing query result caching.
 */

/**
 * Recommended database indexes
 */
export const recommendedIndexes = [
  {
    table: 'users',
    index: 'users_email_idx',
    columns: ['email'],
    unique: true,
    reason: 'Fast authentication lookups',
  },
  {
    table: 'users',
    index: 'users_username_idx',
    columns: ['username'],
    unique: true,
    reason: 'Username-based searches',
  },
  {
    table: 'businesses',
    index: 'businesses_category_location_idx',
    columns: ['category_id', 'location_id'],
    reason: 'Category and location-based searches',
  },
  {
    table: 'businesses',
    index: 'businesses_location_idx',
    columns: ['location_id'],
    reason: 'Location-based searches',
  },
  {
    table: 'businesses',
    index: 'businesses_slug_idx',
    columns: ['slug'],
    unique: true,
    reason: 'Business profile lookups by slug',
  },
  {
    table: 'businesses',
    index: 'businesses_rating_idx',
    columns: ['rating'],
    reason: 'Sorting by rating',
  },
  {
    table: 'businesses',
    index: 'businesses_created_at_idx',
    columns: ['created_at'],
    reason: 'Sorting by date',
  },
  {
    table: 'searches',
    index: 'searches_user_created_idx',
    columns: ['user_id', 'created_at'],
    reason: 'User search history',
  },
  {
    table: 'searches',
    index: 'searches_query_idx',
    columns: ['query'],
    reason: 'Query analytics',
  },
  {
    table: 'reviews',
    index: 'reviews_business_idx',
    columns: ['business_id'],
    reason: 'Loading business reviews',
  },
  {
    table: 'reviews',
    index: 'reviews_user_idx',
    columns: ['user_id'],
    reason: 'User review history',
  },
  {
    table: 'categories',
    index: 'categories_slug_idx',
    columns: ['slug'],
    unique: true,
    reason: 'Category lookups by slug',
  },
  {
    table: 'locations',
    index: 'locations_slug_idx',
    columns: ['slug'],
    unique: true,
    reason: 'Location lookups by slug',
  },
]

/**
 * SQL statements to create recommended indexes
 */
export const createIndexStatements = recommendedIndexes.map(idx => {
  const columns = idx.columns.join(', ')
  if (idx.unique) {
    return `CREATE UNIQUE INDEX IF NOT EXISTS ${idx.index} ON ${idx.table} (${columns});`
  }
  return `CREATE INDEX IF NOT EXISTS ${idx.index} ON ${idx.table} (${columns});`
})

/**
 * N+1 Query Prevention Guidelines
 */
export const nPlusOnePrevention = {
  /**
   * Problem: Loading business reviews in a loop
   * Solution: Eager load with JOIN
   */
  businessReviews: `
    -- Bad (N+1 queries):
    SELECT * FROM businesses;
    -- For each business: SELECT * FROM reviews WHERE business_id = ?
    
    -- Good (1 query):
    SELECT 
      b.*,
      json_agg(r.*) as reviews
    FROM businesses b
    LEFT JOIN reviews r ON b.id = r.business_id
    GROUP BY b.id;
  `,

  /**
   * Problem: Loading categories for each business
   * Solution: Eager load categories
   */
  businessCategories: `
    -- Bad (N+1 queries):
    SELECT * FROM businesses;
    -- For each business: SELECT c.* FROM categories c JOIN business_categories bc ON ...
    
    -- Good (1 query with CTE):
    WITH business_cats AS (
      SELECT bc.business_id, c.*
      FROM business_categories bc
      JOIN categories c ON bc.category_id = c.id
    )
    SELECT 
      b.*,
      json_agg(bc.*) as categories
    FROM businesses b
    LEFT JOIN business_cats bc ON b.id = bc.business_id
    GROUP BY b.id;
  `,

  /**
   * Problem: Loading user for each review
   * Solution: Include user data in review query
   */
  reviewUsers: `
    -- Bad (N+1 queries):
    SELECT * FROM reviews WHERE business_id = ?;
    -- For each review: SELECT * FROM users WHERE id = ?
    
    -- Good (1 query):
    SELECT 
      r.*,
      u.id as user_id,
      u.name as user_name,
      u.avatar as user_avatar
    FROM reviews r
    JOIN users u ON r.user_id = u.id
    WHERE r.business_id = ?;
  `,
}

/**
 * Query result caching strategies
 */
export const queryCacheStrategies = {
  /**
   * Cache expensive aggregations
   */
  aggregations: {
    'top_categories': {
      query: `
        SELECT 
          c.id,
          c.name,
          c.slug,
          COUNT(b.id) as business_count
        FROM categories c
        LEFT JOIN businesses b ON c.id = b.category_id
        GROUP BY c.id
        ORDER BY business_count DESC
        LIMIT 10;
      `,
      ttl: 3600000, // 1 hour
      key: 'aggregation:top_categories',
      tags: ['category', 'aggregation'],
    },

    'trending_searches': {
      query: `
        SELECT 
          query,
          COUNT(*) as search_count
        FROM searches
        WHERE created_at > NOW() - INTERVAL '7 days'
        GROUP BY query
        ORDER BY search_count DESC
        LIMIT 20;
      `,
      ttl: 300000, // 5 minutes
      key: 'aggregation:trending_searches',
      tags: ['search', 'aggregation'],
    },

    'top_businesses': {
      query: `
        SELECT 
          b.*,
          COUNT(r.id) as review_count,
          AVG(r.rating) as avg_rating
        FROM businesses b
        LEFT JOIN reviews r ON b.id = r.business_id
        WHERE b.is_verified = true
        GROUP BY b.id
        ORDER BY avg_rating DESC, review_count DESC
        LIMIT 10;
      `,
      ttl: 1800000, // 30 minutes
      key: 'aggregation:top_businesses',
      tags: ['business', 'aggregation'],
    },
  },

  /**
   * Cache pagination results
   */
  pagination: {
    prefix: 'page:',
    ttl: 300000, // 5 minutes
    tag: 'pagination',
  },
}

/**
 * Connection pooling configuration
 */
export const connectionPoolConfig = {
  // PostgreSQL connection pool
  postgres: {
    min: 2,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  },

  // MySQL connection pool
  mysql: {
    connectionLimit: 20,
    waitForConnections: true,
    queueLimit: 0,
  },

  // MongoDB connection pool
  mongodb: {
    minPoolSize: 2,
    maxPoolSize: 20,
    maxIdleTimeMS: 60000,
    waitQueueTimeoutMS: 10000,
  },
}

/**
 * Slow query logging
 */
export interface SlowQuery {
  query: string
  duration: number
  timestamp: Date
  params?: Record<string, unknown>
}

export const slowQueryThresholds = {
  warning: 500, // 500ms - log warning
  critical: 2000, // 2000ms - log error and alert
}

/**
 * Log slow query
 */
export function logSlowQuery(
  query: string,
  duration: number,
  params?: Record<string, unknown>
): void {
  const slowQuery: SlowQuery = {
    query,
    duration,
    timestamp: new Date(),
    params,
  }

  if (duration > slowQueryThresholds.critical) {
    console.error('[CRITICAL] Slow query detected:', slowQuery)
    // In production, send to monitoring service
    // sendToAlertingService(slowQuery)
  } else if (duration > slowQueryThresholds.warning) {
    console.warn('[WARNING] Slow query detected:', slowQuery)
  }
}

/**
 * Query optimization checklist
 */
export const optimizationChecklist = {
  indexes: [
    'Create indexes on frequently queried columns',
    'Use composite indexes for multi-column queries',
    'Cover indexes to avoid table lookups',
    'Monitor index usage and remove unused indexes',
  ],

  queries: [
    'Use SELECT only needed columns',
    'Use LIMIT to limit result sets',
    'Avoid SELECT * in production',
    'Use prepared statements for parameterized queries',
    'Use EXPLAIN ANALYZE to analyze query performance',
  ],

  joins: [
    'Use JOIN with ON clause instead of WHERE for joins',
    'Index foreign key columns',
    'Avoid joining too many tables (>5)',
    'Consider denormalization for frequently joined data',
  ],

  caching: [
    'Cache expensive aggregations',
    'Cache pagination results',
    'Use cache-aside pattern for frequently accessed data',
    'Implement cache invalidation on data updates',
  ],

  nPlusOne: [
    'Identify N+1 query problems with query log analysis',
    'Use eager loading (JOIN) instead of lazy loading',
    'Use batch queries to fetch related data',
    'Consider data loader patterns for GraphQL APIs',
  ],
}

/**
 * Database query performance metrics
 */
export interface QueryMetrics {
  queryCount: number
  totalDuration: number
  avgDuration: number
  slowQueries: number
  cacheHitRate: number
}

/**
 * Data loader for batching queries
 * Prevents N+1 problems by batching related queries
 */
export class DataLoader<K, V> {
  private batchLoadFn: (keys: K[]) => Promise<Map<K, V>>
  private batch: K[] = []
  private promiseMap = new Map<K, Promise<V>>()
  private batchScheduleTimer: NodeJS.Timeout | null = null

  constructor(
    batchLoadFn: (keys: K[]) => Promise<Map<K, V>>,
    options: {
      batchScheduleDelay?: number
    } = {}
  ) {
    this.batchLoadFn = batchLoadFn
  }

  /**
   * Load a single value
   */
  load(key: K): Promise<V> {
    // Return existing promise if already loading
    const existing = this.promiseMap.get(key)
    if (existing) return existing

    // Create new promise and add to batch
    const promise = new Promise<V>((resolve, reject) => {
      this.batch.push(key)

      this.promiseMap.set(
        key,
        promise.then(
          value => {
            this.resolveKey(key, value)
            return value
          },
          error => {
            this.rejectKey(key, error)
            throw error
          }
        )
      )

      // Schedule batch execution
      if (this.batchScheduleTimer) return

      this.batchScheduleTimer = setTimeout(() => {
        this.executeBatch()
      }, 10) // 10ms delay to batch multiple requests
    })

    return promise
  }

  /**
   * Execute batch load
   */
  private async executeBatch(): Promise<void> {
    const batch = [...this.batch]
    this.batch = []
    this.batchScheduleTimer = null

    const result = await this.batchLoadFn(batch)

    // Resolve all promises
    for (const key of batch) {
      const value = result.get(key)
      if (value !== undefined) {
        this.resolveKey(key, value)
      } else {
        this.rejectKey(key, new Error(`No value found for key: ${key}`))
      }
    }
  }

  /**
   * Resolve a specific key
   */
  private resolveKey(key: K, value: V): void {
    this.promiseMap.delete(key)
  }

  /**
   * Reject a specific key
   */
  private rejectKey(key: K, error: Error): void {
    this.promiseMap.delete(key)
  }

  /**
   * Clear all pending batches
   */
  clearAll(): void {
    this.batch = []
    if (this.batchScheduleTimer) {
      clearTimeout(this.batchScheduleTimer)
      this.batchScheduleTimer = null
    }
    this.promiseMap.clear()
  }
}
