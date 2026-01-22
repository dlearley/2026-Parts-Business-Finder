# Asset Optimization

## Goals

- Content-hashed filenames for long-term caching
- Minimal JS/CSS transfer size
- Stable chunking for good cache reuse
- Explicit cache headers at CDN + browser
- Optional Subresource Integrity (SRI) for static assets

## Vite build settings

A production-oriented Vite config is provided in [`/vite.config.ts`](../vite.config.ts). Key settings:

- `build.manifest: true` to generate `dist/manifest.json`
- `rollupOptions.output.manualChunks` to split vendor/UI/utilities
- `assetsInlineLimit: 0` to avoid bloating JS bundles with base64 assets

## Next.js build settings

If using Next.js, [`/next.config.js`](../next.config.js) includes:

- `images.formats: ['image/avif','image/webp']`
- A `headers()` implementation that sets caching rules for immutable static assets

## Manifest generation

After building, generate a deploy-time manifest with SRI hashes:

```bash
node scripts/generate-manifest.js --dir dist --out asset-manifest.json --baseUrl https://assets.partsfinder.com
```

The output includes:

- `assets`: logical name → path
- `cdn`: logical name → CDN URL
- `integrity`: relative path → `sha384-...`

## Recommended cache headers

- Hashed assets: `Cache-Control: public, max-age=31536000, immutable`
- Revisioned assets: `Cache-Control: public, max-age=3600, must-revalidate`
- HTML: `Cache-Control: no-cache, no-store, must-revalidate`
