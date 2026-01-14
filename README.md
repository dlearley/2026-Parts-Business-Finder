# 2026 Parts Business Finder

A high-performance web application for finding automotive parts businesses, built with Next.js and optimized for speed and scalability.

## Performance Optimizations

This application implements comprehensive performance optimizations including:

- **Multi-layer caching**: Browser, CDN, and server-side caching
- **Code splitting**: Route-based and component-based lazy loading
- **Image optimization**: Automatic WebP/AVIF generation with Next.js Image component
- **Bundle optimization**: Target < 150KB initial bundle (gzipped)
- **Database optimization**: Indexed queries and result caching
- **Performance monitoring**: Core Web Vitals tracking and dashboard

### Target Metrics

| Metric | Target |
|--------|--------|
| Initial Bundle Size | < 150KB (gzipped) |
| First Contentful Paint (FCP) | < 1.5s |
| Largest Contentful Paint (LCP) | < 2.5s |
| Cumulative Layout Shift (CLS) | < 0.1 |
| Time to Interactive (TTI) | < 3.5s |
| Lighthouse Score | > 90 |
| Cache Hit Rate | > 60% |
| API Response Time (p95) | < 500ms |

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
```

### Production

```bash
npm start
```

## Performance Tools

### Bundle Analysis

```bash
npm run analyze
```

This generates a detailed bundle analysis showing the size of each chunk.

### Lighthouse Audit

```bash
npm run lighthouse
```

Runs a Lighthouse audit and saves the report as `lighthouse-report.html`.

### Performance Tests

```bash
npm run test:performance
```

Runs performance-related tests including cache effectiveness and API response times.

### Type Checking

```bash
npm run typecheck
```

## Project Structure

```
/
├── app/                    # Next.js App Router
│   ├── admin/             # Admin dashboard
│   │   └── performance/   # Performance monitoring dashboard
│   ├── api/               # API routes
│   │   ├── cache/         # Cache management endpoints
│   │   └── metrics/       # Metrics collection endpoint
│   ├── layout.tsx         # Root layout with optimizations
│   ├── middleware.ts      # Caching headers middleware
│   └── page.tsx           # Home page with lazy loading
├── components/            # React components
│   ├── OptimizedImage.tsx # Optimized image wrapper
│   └── ...
├── lib/
│   ├── caching/           # Caching implementations
│   │   ├── api-cache.ts   # Server-side API caching
│   │   ├── http-headers.ts # HTTP cache headers
│   │   ├── local-storage.ts # Browser local storage cache
│   │   ├── query-optimization.ts # Database optimization
│   │   └── redis.ts       # Redis caching (production)
│   ├── performance/       # Performance utilities
│   │   ├── code-splitting.ts # Code splitting config
│   │   └── web-vitals.ts  # Web Vitals tracking
│   └── utils.ts           # Utility functions
├── __tests__/             # Test files
│   └── performance/       # Performance tests
├── docs/                  # Documentation
│   ├── PERFORMANCE.md     # Performance guide
│   └── OPTIMIZATION_CHECKLIST.md # Optimization checklist
└── public/                # Static assets
```

## Caching Strategy

### Browser Caching

- **Static assets**: Cached for 1 year with immutable flag
- **API responses**: Cached for 5-60 minutes based on data freshness
- **Local storage**: User preferences and search history

### Server-Side Caching

- **Search results**: 15 minutes
- **Business profiles**: 30 minutes
- **Category listings**: 1 hour
- **User data**: 5 minutes

### Cache Invalidation

Use the cache management endpoints:

```bash
# Get cache statistics
GET /api/cache

# Clear all caches
DELETE /api/cache

# Invalidate by tags
POST /api/cache/invalidate
{
  "tags": ["business:123", "category:auto"]
}
```

## Monitoring

### Performance Dashboard

View real-time metrics at `/admin/performance`:

- Core Web Vitals (LCP, FCP, CLS, FID)
- Cache statistics and utilization
- API health and response times
- Optimization recommendations

### Web Vitals

Core Web Vitals are automatically collected and sent to `/api/metrics`.

## Environment Variables

Create a `.env.local` file:

```env
# Redis (optional, for production)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# Analytics (optional)
NEXT_PUBLIC_GA_ID=
NEXT_PUBLIC_SENTRY_DSN=
```

## Deployment

### Vercel (Recommended)

This project is optimized for Vercel deployment:

1. Push your code to GitHub
2. Import project in Vercel
3. Deploy automatically

Vercel provides:
- Automatic CDN via Edge Network
- Image optimization
- ISR (Incremental Static Regeneration)
- Zero-configuration deployments

### Other Platforms

Ensure your platform supports:
- Node.js 18+
- Edge functions/API routes
- Image optimization
- Static file serving with CDN

## Performance Best Practices

### Code Splitting

```typescript
// Lazy load heavy components
const Map = dynamic(() => import('@/components/Map'), {
  loading: () => <MapSkeleton />,
  ssr: false,
})
```

### Image Optimization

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

### API Caching

```typescript
import { withCache } from '@/lib/caching/api-cache'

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
```

## Documentation

- [Performance Guide](./docs/PERFORMANCE.md) - Comprehensive performance optimization documentation
- [Optimization Checklist](./docs/OPTIMIZATION_CHECKLIST.md) - Checklist for implementing optimizations

## Contributing

When making changes to the codebase:

1. Follow the performance optimization checklist
2. Run performance tests before committing
3. Ensure bundle size targets are met
4. Monitor Core Web Vitals
5. Update documentation as needed

## License

MIT

## Support

For performance-related issues:
1. Check [PERFORMANCE.md](./docs/PERFORMANCE.md) troubleshooting section
2. Review [OPTIMIZATION_CHECKLIST.md](./docs/OPTIMIZATION_CHECKLIST.md)
3. Monitor the performance dashboard at `/admin/performance`
