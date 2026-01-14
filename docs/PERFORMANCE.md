# Performance Optimization Guide

This guide explains the performance optimization strategy for the 2026 Parts Business Finder application and provides best practices for developers.

## Overview

The application implements a multi-layer caching strategy and performance optimizations to achieve fast load times and optimal user experience:

- **Initial JavaScript bundle**: < 150KB (gzipped)
- **First Contentful Paint (FCP)**: < 1.5s
- **Largest Contentful Paint (LCP)**: < 2.5s
- **Cumulative Layout Shift (CLS)**: < 0.1
- **Lighthouse performance score**: > 90

## Architecture

### Caching Layers

```
Request → Browser Cache → CDN → Server Cache → Database
```

1. **Browser Cache**: Static assets cached for 1 year with immutable flag
2. **CDN**: Vercel Edge Network for global content delivery
3. **Server Cache**: In-memory cache (LRU) with tag-based invalidation
4. **Database**: Optimized queries with result caching

### Cache Configuration

| Content Type | TTL | Strategy |
|--------------|-----|----------|
| Static assets | 1 year | Immutable with content hash |
| Search results | 15 min | Cache-aside with revalidation |
| Business profiles | 30 min | Cache-aside with tag invalidation |
| Category listings | 1 hour | Static cache |
| User data | 5 min | Private cache with revalidation |
| Real-time data | 0 | No cache |

## Frontend Optimization

### Code Splitting

The application uses route-based and component-based code splitting:

```typescript
// Lazy load route components
const SearchPage = dynamic(() => import('@/app/search/page'))

// Lazy load heavy components
const Map = dynamic(() => import('@/components/Map'), {
  loading: () => <MapSkeleton />,
  ssr: false,
})
```

### Image Optimization

All images use the `OptimizedImage` component which:

- Automatically generates WebP/AVIF formats
- Implements responsive srcsets
- Adds blur placeholder during load
- Lazy loads off-screen images

```typescript
import { OptimizedImage } from '@/components/OptimizedImage'

<OptimizedImage
  src="/images/business.jpg"
  alt="Business name"
  width={800}
  height={600}
  priority={true} // For above-the-fold images
  sizes="(max-width: 768px) 100vw, 50vw"
/>
```

### Bundle Analysis

Run bundle analyzer to identify optimization opportunities:

```bash
ANALYZE=true npm run build
```

## Server-Side Caching

### API Response Caching

Use the `withCache` helper for cached API responses:

```typescript
import { withCache } from '@/lib/caching/api-cache'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q') || ''

  const { data, cached } = await withCache(
    'search',
    async () => {
      return await searchBusinesses(query)
    },
    {
      ttl: 15 * 60 * 1000, // 15 minutes
      tags: ['search', `query:${query}`],
    }
  )({ query })

  return NextResponse.json(data)
}
```

### Cache Invalidation

Invalidate cache when data changes:

```typescript
import { cacheInvalidation } from '@/lib/caching/api-cache'

// After updating a business
await updateBusiness(id, data)
cacheInvalidation.invalidateBusiness(id)

// After creating a business
await createBusiness(data)
cacheInvalidation.invalidateByTags(['category:auto'])
```

## Browser Caching

### HTTP Cache Headers

The middleware automatically adds appropriate cache headers based on content type:

```typescript
// Static assets: Cache-Control: public, max-age=31536000, immutable
// API search: Cache-Control: public, max-age=900, s-maxage=900, stale-while-revalidate=300
// API business: Cache-Control: public, max-age=1800, s-maxage=1800, stale-while-revalidate=600
```

### Local Storage

Cache user preferences and search history:

```typescript
import { userPreferencesCache, searchHistoryCache, apiCache } from '@/lib/caching/local-storage'

// User preferences
userPreferencesCache.setTheme('dark')
const theme = userPreferencesCache.getTheme()

// Search history
searchHistoryCache.addSearch('auto parts', { category: 'auto' })
const history = searchHistoryCache.getHistory()

// API responses
apiCache.set('/api/business/1', { id: 1, name: 'Test' }, 300000)
const cached = apiCache.get('/api/business/1')
```

## Database Optimization

### Indexes

Recommended indexes are defined in `/lib/caching/query-optimization.ts`:

```sql
CREATE INDEX businesses_category_location_idx ON businesses (category_id, location_id);
CREATE INDEX businesses_slug_idx ON businesses (slug);
CREATE INDEX reviews_business_idx ON reviews (business_id);
```

### N+1 Query Prevention

Use eager loading to prevent N+1 queries:

```typescript
// Bad: N+1 queries
const businesses = await db.businesses.findMany()
for (const business of businesses) {
  business.reviews = await db.reviews.findMany({ where: { businessId: business.id } })
}

// Good: Single query with eager loading
const businesses = await db.businesses.findMany({
  include: {
    reviews: true,
    category: true,
  },
})
```

## Performance Monitoring

### Web Vitals Tracking

Web Vitals are automatically collected and sent to `/api/metrics`:

- Largest Contentful Paint (LCP)
- First Input Delay (FID)
- Cumulative Layout Shift (CLS)
- First Contentful Paint (FCP)
- Time to First Byte (TTFB)

### Performance Dashboard

View real-time metrics at `/admin/performance`:

- Core Web Vitals with ratings
- Cache hit rates and utilization
- API health and response times
- Optimization recommendations

## Best Practices

### 1. Code Splitting

- Use `dynamic()` for heavy components
- Split routes into separate pages
- Lazy load third-party libraries
- Prefetch likely navigation routes

### 2. Image Optimization

- Always use `OptimizedImage` component
- Provide correct dimensions
- Use priority for above-the-fold images
- Optimize images before upload (WebP format)

### 3. Caching Strategy

- Cache frequently accessed data
- Use appropriate TTL based on data freshness
- Implement cache invalidation on data updates
- Monitor cache hit rates

### 4. Database Queries

- Create indexes on frequently queried columns
- Use eager loading to prevent N+1 queries
- Avoid SELECT * - select only needed columns
- Cache expensive aggregations

### 5. Performance Monitoring

- Monitor Core Web Vitals regularly
- Set up alerts for performance degradation
- Review slow query logs
- Track cache effectiveness

## Tools and Commands

### Bundle Analysis
```bash
npm run analyze
```

### Lighthouse Audit
```bash
npm run lighthouse
```

### Performance Tests
```bash
npm run test:performance
```

### Load Tests
```bash
npm run test:load
```

## Troubleshooting

### High LCP
- Optimize images (use WebP, reduce size)
- Implement route prefetching
- Use priority loading for above-the-fold content
- Minimize JavaScript blocking

### High CLS
- Reserve space for dynamic content
- Use skeleton loaders
- Avoid inserting content above existing content
- Set explicit dimensions for images and media

### Low Cache Hit Rate
- Review cache TTLs
- Check cache key generation
- Verify cache invalidation isn't too aggressive
- Monitor cache size limits

### Slow API Responses
- Add database indexes
- Optimize queries
- Implement query result caching
- Use connection pooling

## Further Reading

- [Next.js Performance](https://nextjs.org/docs/app/building-your-application/optimizing)
- [Web Vitals](https://web.dev/vitals/)
- [HTTP Caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching)
- [Image Optimization](https://nextjs.org/docs/app/api-reference/components/image)
