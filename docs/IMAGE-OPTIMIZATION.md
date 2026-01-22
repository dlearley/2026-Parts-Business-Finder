# Image Optimization

## Strategy

- Prefer CDN-based transformations when available:
  - Cloudflare Image Resizing: `/cdn-cgi/image/width=640,format=webp/...`
  - Or a dedicated service (Imgix / ImageKit)
- Generate responsive variants for core product imagery:
  - widths: 320 / 640 / 1280
  - formats: AVIF + WebP + JPEG fallback

## Local/batch optimization

This repo includes a batch optimizer script:

- Config: [`/image-optimization.config.js`](../image-optimization.config.js)
- Runner: `scripts/optimize-images.js`

Usage:

```bash
node scripts/optimize-images.js
```

Preferred dependency: `sharp`.

If `sharp` is unavailable, the script can use CLI tools if installed:

- ImageMagick (`magick` or `convert`)
- `cwebp`
- `avifenc`

## Recommended HTML pattern

Use `<picture>` with AVIF/WebP sources and a JPG fallback, plus lazy loading and async decode:

```html
<picture>
  <source type="image/avif" srcset="/images/generated/product-320w.avif 320w, /images/generated/product-640w.avif 640w, /images/generated/product-1280w.avif 1280w" />
  <source type="image/webp" srcset="/images/generated/product-320w.webp 320w, /images/generated/product-640w.webp 640w, /images/generated/product-1280w.webp 1280w" />
  <img src="/images/generated/product-1280w.jpg" loading="lazy" decoding="async" alt="Product" />
</picture>
```
