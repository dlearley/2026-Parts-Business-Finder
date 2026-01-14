# Optimization Checklist

Use this checklist to ensure your changes follow performance best practices.

## Frontend Optimization

### Code Splitting
- [ ] Use `dynamic()` for heavy components (maps, charts, rich text editors)
- [ ] Split routes into separate pages using Next.js App Router
- [ ] Lazy load third-party libraries on client side
- [ ] Implement prefetching for likely navigation routes
- [ ] Separate vendor chunk from application code
- [ ] Remove unused dependencies and code
- [ ] Run `npm run analyze` and review bundle size

### Image Optimization
- [ ] All images use `OptimizedImage` component
- [ ] Images are provided in WebP/AVIF format (automatic with Next.js)
- [ ] Appropriate dimensions set for each breakpoint
- [ ] Priority loading for above-the-fold images
- [ ] Lazy loading for off-screen images
- [ ] Placeholder/blur effect during load
- [ ] Image size optimized before upload (< 500KB recommended)

### Bundle Size
- [ ] Initial JavaScript bundle < 150KB (gzipped)
- [ ] Vendor chunk < 100KB (gzipped)
- [ ] Individual page chunks < 50KB (gzipped)
- [ ] Tree-shaking enabled (SWC compiler)
- [ ] Source maps disabled in production
- [ ] Dead code removed from dependencies

## Browser Caching

### HTTP Headers
- [ ] Static assets cached for 1 year with immutable flag
- [ ] API responses have appropriate TTL based on data type
- [ ] ETag headers implemented for asset versioning
- [ ] Last-Modified headers for revalidation
- [ ] Vary headers for cache key variations
- [ ] Cache-Control directives correctly set

### Local Storage
- [ ] User preferences cached (theme, language, filters)
- [ ] Search history stored locally
- [ ] Recent API responses cached with TTL
- [ ] Cache expiration strategy implemented
- [ ] Cache invalidation methods available

## Server-Side Caching

### API Caching
- [ ] API endpoints use `withCache` helper
- [ ] Appropriate TTL based on data freshness:
  - [ ] Search results: 15 minutes
  - [ ] Business profiles: 30 minutes
  - [ ] Category listings: 1 hour
  - [ ] User data: 5 minutes
  - [ ] Real-time data: No cache
- [ ] Cache tags implemented for invalidation
- [ ] Conditional requests supported (If-None-Match)
- [ ] Private data not cached for other users

### Cache Invalidation
- [ ] Cache invalidated on data updates
- [ ] Tag-based invalidation working correctly
- [ ] Manual cache invalidation endpoint functional
- [ ] Cache warming for frequently accessed data (optional)

## Database Optimization

### Indexes
- [ ] Indexes on frequently queried columns
- [ ] Composite indexes for multi-column queries
- [ ] Unique indexes on unique constraints
- [ ] Index usage monitored
- [ ] Unused indexes removed

### Query Optimization
- [ ] No SELECT * queries in production
- [ ] Eager loading prevents N+1 problems
- [ ] Data loader patterns used for GraphQL
- [ ] LIMIT clause used for paginated queries
- [ ] Expensive aggregations cached
- [ ] Connection pooling configured

### Slow Query Monitoring
- [ ] Slow query threshold configured (500ms warning, 2000ms critical)
- [ ] Slow queries logged
- [ ] Alerts for critically slow queries

## Performance Metrics

### Core Web Vitals
- [ ] Largest Contentful Paint (LCP) < 2.5s
- [ ] First Input Delay (FID) < 100ms
- [ ] Cumulative Layout Shift (CLS) < 0.1
- [ ] First Contentful Paint (FCP) < 1.5s
- [ ] Time to Interactive (TTI) < 3.5s

### Page Load
- [ ] Page load time < 3 seconds
- [ ] Time to First Byte (TTFB) < 800ms
- [ ] No render-blocking resources
- [ ] Critical CSS inline

### API Performance
- [ ] API response time p95 < 500ms
- [ ] Average API response time < 200ms
- [ ] Concurrent requests handled efficiently
- [ ] Cache hit rate > 60% for common endpoints

## Monitoring and Analytics

### Web Vitals
- [ ] Web Vitals collection initialized
- [ ] Metrics sent to `/api/metrics` endpoint
- [ ] Real User Monitoring (RUM) implemented
- [ ] Dashboard for performance tracking

### Logging
- [ ] Slow API requests (> 1s) logged
- [ ] Slow page loads (> 3s) logged
- [ ] Core Web Vitals degradation alerted
- [ ] Error rate monitoring active

### Analytics
- [ ] Vercel Analytics integrated (optional)
- [ ] Sentry for error tracking (optional)
- [ ] Custom metrics tracked
- [ ] Performance trends monitored

## Testing

### Performance Tests
- [ ] Bundle size tests passing
- [ ] Page load time tests passing
- [ ] API response time tests passing
- [ ] Cache effectiveness tests passing

### Lighthouse
- [ ] Lighthouse score > 90
- [ ] Performance budget configured
- [ ] Automated audits on CI (Lighthouse CI)

### Load Testing
- [ ] Load test scenarios created (k6 or Artillery)
- [ ] Cache behavior tested under load
- [ ] Cache hit rates measured (> 90% under load)
- [ ] API endpoints stress tested

## Configuration Files

### next.config.ts
- [ ] `swcMinify: true`
- [ ] `compress: true`
- [ ] `productionBrowserSourceMaps: false`
- [ ] Image optimization configured
- [ ] ISR (Incremental Static Regeneration) configured
- [ ] Cache headers configured

### Package.json
- [ ] Performance dependencies included:
  - [ ] `@next/bundle-analyzer`
  - [ ] `web-vitals`
  - [ ] `lru-cache`

## CDN and Deployment

### CDN Configuration
- [ ] Static assets served from CDN
- [ ] CDN cache rules configured
- [ ] Cache purge on deployment configured
- [ ] Geographic distribution for global users

### Deployment
- [ ] Production build optimized
- [ ] Environment variables configured
- [ ] Database connection pooling configured
- [ ] Redis configured (production only)

## Documentation

- [ ] Performance guide documented (PERFORMANCE.md)
- [ ] Optimization checklist maintained
- [ ] Cache TTLs documented
- [ ] Troubleshooting guide available

## Pre-Deployment Checklist

Before deploying to production:

- [ ] Run `npm run build` successfully
- [ ] Run `npm run analyze` and review bundle
- [ ] Run `npm run test:performance` and all tests pass
- [ ] Run `npm run lighthouse` and score > 90
- [ ] Check Core Web Vitals are in "Good" range
- [ ] Verify cache hit rates > 60%
- [ ] No performance regressions detected
- [ ] Documentation updated

## Common Performance Pitfalls

### ❌ Don't
- Load heavy libraries synchronously
- Use `SELECT *` in database queries
- Cache real-time or frequently changing data
- Ignore N+1 query problems
- Skip image optimization
- Cache data without invalidation strategy
- Bundle all JavaScript together
- Use images larger than needed
- Ignore slow query logs
- Disable tree-shaking

### ✅ Do
- Implement code splitting
- Use eager loading for related data
- Set appropriate TTL based on data freshness
- Monitor cache hit rates
- Optimize images before upload
- Implement cache invalidation on updates
- Analyze bundle size regularly
- Use responsive images
- Review slow queries
- Enable all optimization features

## Performance Optimization Process

1. **Measure First**
   - Run Lighthouse audit
   - Check bundle size
   - Measure page load time
   - Review cache hit rates

2. **Identify Bottlenecks**
   - Use DevTools Performance tab
   - Review Network waterfall
   - Check bundle analyzer
   - Analyze slow queries

3. **Implement Optimizations**
   - Code splitting
   - Image optimization
   - Caching strategy
   - Query optimization

4. **Verify Improvements**
   - Re-run Lighthouse
   - Measure bundle size
   - Check Core Web Vitals
   - Monitor cache hit rates

5. **Monitor Ongoing**
   - Track performance trends
   - Set up alerts
   - Review metrics regularly
   - Iterate as needed

## Performance Budget Enforcement

Configure these budgets in your CI/CD:

```json
{
  "budgets": [
    {
      "path": "app/**/*.js",
      "maxSize": "150KB",
      "gzip": true
    },
    {
      "path": "chunks/**/*.js",
      "maxSize": "50KB",
      "gzip": true
    }
  ]
}
```

## Performance Metrics Targets

| Metric | Target | Current | Status |
|--------|--------|---------|--------|
| LCP | < 2.5s | ___ | ⬜ |
| FCP | < 1.5s | ___ | ⬜ |
| CLS | < 0.1 | ___ | ⬜ |
| FID | < 100ms | ___ | ⬜ |
| TTI | < 3.5s | ___ | ⬜ |
| Bundle Size | < 150KB | ___ | ⬜ |
| Lighthouse | > 90 | ___ | ⬜ |
| Cache Hit Rate | > 60% | ___ | ⬜ |
| API Response (p95) | < 500ms | ___ | ⬜ |

## Resources

- [Web.dev Performance](https://web.dev/performance/)
- [Next.js Optimization](https://nextjs.org/docs/app/building-your-application/optimizing)
- [Lighthouse](https://developers.google.com/web/tools/lighthouse)
- [WebPageTest](https://www.webpagetest.org/)
