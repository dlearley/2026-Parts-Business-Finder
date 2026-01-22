# CDN Setup (Parts Business Finder 2026)

This repo provides a CDN + static asset delivery blueprint optimized for global performance, low origin load, and predictable cache behavior.

## Architecture

- **Primary CDN**: Cloudflare in front of `assets.partsfinder.com` and optionally `api.partsfinder.com`
- **Secondary CDN (optional)**: AWS CloudFront for redundancy or if your origin storage is S3
- **Origins**
  - Static: `assets.partsfinder.com` (recommended: S3 or object storage)
  - API: `api.partsfinder.com`

## Cloudflare

### 1) DNS

- Add `assets.partsfinder.com` (CNAME) to your origin (S3 website endpoint or load balancer)
- Add `api.partsfinder.com` (CNAME) to your API origin

### 2) TLS

Recommended:

- SSL/TLS mode: **Full (strict)**
- Minimum TLS version: **1.3**
- Enable: HTTP/3, OCSP stapling

The intended configuration lives in [`/cloudflare.json`](../cloudflare.json).

### 3) Cache rules

High-level behavior:

- `*.html` and `/`: **no cache** (always revalidate)
- Hashed assets under `/assets/**`: **1 year + immutable**
- Images under `/images/**`: **30 days**
- API responses: short-lived cache (edge 5 min, browser 1 min) where safe

The canonical rule set is in:

- [`/cloudflare.json`](../cloudflare.json)
- [`/cdn-cache-rules.json`](../cdn-cache-rules.json)

### 4) Compression

- Enable Brotli + gzip for text assets
- Avoid compressing already-compressed binaries (images, videos)

### 5) Security

- Enable managed DDoS protections
- Enable bot mitigation
- Add edge rate limiting for `/assets/` and API routes
- Use origin authentication header (example: `X-Origin-Secret`) to prevent direct-to-origin bypass

## CloudFront (optional)

If you want CloudFront in front of S3 or for multi-CDN:

- Use Origin Shield (us-east-1 is a good default)
- Use managed policies for caching where possible
- Disable caching for HTML routes

A starter template is provided in [`/cloudfront-distribution.json`](../cloudfront-distribution.json).

## Verification checklist

- `Cache-Control` matches intent per route type
- CDN responses include cache headers (`cf-cache-status` or `x-cache`)
- p95 CDN latency < 100ms regionally; < 500ms globally
- Cache hit ratio for static assets > 85%

## Monitoring

- Run health checks: `monitoring/cdn-health.ts`
- Convert results into Prometheus text: `monitoring/performance-metrics.ts`
- Import Grafana dashboard: `monitoring/cdn-dashboard.json`
