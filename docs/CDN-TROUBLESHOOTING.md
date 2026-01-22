# CDN Troubleshooting

## Cache is not hitting

- Verify file naming: immutable assets should include a content hash in the filename
- Verify cache headers at the origin:
  - `Cache-Control` must be present and correct
  - Avoid `Set-Cookie` on static responses
- For Cloudflare:
  - Check `cf-cache-status` response header
  - Confirm the cache rule expression matches the URL path
- For CloudFront:
  - Check `x-cache` header
  - Confirm cache policy and origin request policy

## Users still see old assets after deploy

Preferred fix: use content-hashed filenames so cache invalidation is unnecessary.

If you must purge:

- Cloudflare purge: `scripts/invalidate-cache.sh "/assets/*"`
- CloudFront invalidation: set `CLOUDFRONT_DISTRIBUTION_ID` and run `scripts/invalidate-cache.sh "/assets/*"`

## Mixed content / TLS issues

- Ensure CDN edge redirects HTTP → HTTPS
- Ensure origin serves a valid certificate if using Full (strict)
- Enforce minimum TLS 1.3 at the edge (Cloudflare setting)

## 403/401 from CDN

- Confirm origin authentication header is present (if enabled)
- Confirm bucket/object ACL and policy allow CDN/origin access
- For signed URLs:
  - Validate clock skew
  - Validate URL encoding
