# Cache Invalidation

## Recommended approach

Use content-hashed filenames (e.g. `app.a1b2c3d4.js`) so new deployments naturally bypass old cached files.

Use cache invalidation only for:

- `index.html` / HTML shells
- the deploy-time manifest (`asset-manifest.json`)
- non-hashed assets that must update in-place

## Script

This repo includes [`scripts/invalidate-cache.sh`](../scripts/invalidate-cache.sh).

### Cloudflare

Set:

- `CLOUDFLARE_ZONE_ID`
- `CLOUDFLARE_API_TOKEN`

Then purge:

```bash
./scripts/invalidate-cache.sh "/asset-manifest.json,/index.html"
```

To purge everything (avoid unless necessary):

```bash
./scripts/invalidate-cache.sh PURGE_EVERYTHING
```

### CloudFront

Set:

- `CLOUDFRONT_DISTRIBUTION_ID`

Then invalidate:

```bash
./scripts/invalidate-cache.sh "/asset-manifest.json" 
```
