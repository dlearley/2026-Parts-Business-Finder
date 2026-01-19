import fp from 'fastify-plugin';
import { RateLimitService } from '../services/rate-limit.service.js';
import { config } from '../config.js';

async function rateLimiterPlugin(fastify) {
  const rateLimitService = new RateLimitService(fastify.redis, fastify.db, fastify.log);

  fastify.decorate('rateLimitService', rateLimitService);

  fastify.addHook('onRequest', async (req, reply) => {
    if (!config.rateLimiting.enabled) {
      return;
    }

    const path = req.routeOptions?.url || req.url.split('?')[0];

    if (path.startsWith('/health') || path.startsWith('/docs') || path.startsWith('/api/openapi')) {
      return;
    }

    const endpointLimit = rateLimitService.getEndpointRateLimit(path);
    const tier = req.auth?.tier || 'free';
    const defaultTierLimit = config.rateLimiting.tiers[tier]?.perMinute || 100;

    let rateLimit = endpointLimit || defaultTierLimit;
    
    if (req.auth?.apiKey?.rateLimitPerMinute) {
      rateLimit = Math.min(rateLimit, req.auth.apiKey.rateLimitPerMinute);
    }
    const identifier = req.auth?.subject || req.ip;
    const scope = req.auth?.type === 'apiKey' ? 'apiKey' : 'ip';

    const rateLimitResult = await rateLimitService.checkRateLimit(
      identifier,
      rateLimit,
      config.rateLimiting.defaultWindowSeconds,
      scope
    );

    reply.header('X-RateLimit-Limit', rateLimitResult.limit);
    reply.header('X-RateLimit-Remaining', rateLimitResult.remaining);
    reply.header('X-RateLimit-Reset', rateLimitResult.resetAt.toISOString());

    if (!rateLimitResult.allowed) {
      reply.header('Retry-After', rateLimitResult.retryAfter);

      if (req.auth?.apiKey) {
        await rateLimitService.logRateLimitViolation(req.auth.apiKey.id, req.ip, path);
      }

      return reply.code(429).send({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Rate limit exceeded: ${rateLimit} requests per minute`,
          status: 429,
          request_id: req.id,
          details: {
            limit: rateLimitResult.limit,
            window: '1m',
            retry_after: rateLimitResult.retryAfter,
            reset_at: rateLimitResult.resetAt.toISOString()
          }
        }
      });
    }

    if (req.auth?.apiKey && config.features.enableQuotaManagement) {
      const monthlyQuota = req.auth.apiKey.monthlyQuota;
      const quotaResult = await rateLimitService.checkQuota(req.auth.apiKey.id, monthlyQuota);

      reply.header('X-Quota-Limit', quotaResult.limit);
      reply.header('X-Quota-Used', quotaResult.used);
      reply.header('X-Quota-Remaining', quotaResult.remaining);
      reply.header('X-Quota-Reset', quotaResult.resetAt.toISOString());

      if (!quotaResult.allowed) {
        return reply.code(429).send({
          error: {
            code: 'QUOTA_EXCEEDED',
            message: `Monthly quota exceeded: ${monthlyQuota} requests per month`,
            status: 429,
            request_id: req.id,
            details: {
              limit: quotaResult.limit,
              used: quotaResult.used,
              reset_at: quotaResult.resetAt.toISOString()
            }
          }
        });
      }

      const now = new Date();
      const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      await rateLimitService.checkAndNotifyQuota(
        req.auth.apiKey.id,
        quotaResult.used,
        quotaResult.limit,
        periodStart,
        periodEnd
      );
    }
  });
}

export default fp(rateLimiterPlugin);
