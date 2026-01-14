# Rate Limiting

The API uses tier-based rate limiting to ensure fair usage and system stability.

## Rate Limit Tiers

| Tier | Requests/Min | Requests/Day | Concurrent | Cost |
|------|-------------|-------------|-----------|------|
| **FREE** | 10 | 1,000 | 5 | $0 |
| **PRO** | 100 | 100,000 | 25 | $99/mo |
| **ENTERPRISE** | 1,000 | Unlimited | Unlimited | Custom |
| **PARTNER** | Unlimited | Unlimited | Unlimited | Revenue share |

## Rate Limit Headers
All API responses include headers indicating your current rate limit status:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1705334400
X-RateLimit-Retry-After: 60
```

## Handling Rate Limits
When you exceed your limit, the API returns a `429 Too Many Requests` status code. You should:
1. Check the `X-RateLimit-Retry-After` header to see when you can try again.
2. Implement exponential backoff in your client.
3. Consider upgrading your tier if you consistently hit limits.
