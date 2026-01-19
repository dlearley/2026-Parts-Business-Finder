import { config } from '../config.js';

export class RateLimitService {
  constructor(redis, db, logger) {
    this.redis = redis;
    this.db = db;
    this.logger = logger;
  }

  getRateLimitKey(identifier, scope = 'global') {
    return `ratelimit:${scope}:${identifier}`;
  }

  getQuotaKey(apiKeyId, period) {
    return `quota:${apiKeyId}:${period}`;
  }

  async checkRateLimit(identifier, limit, windowSeconds = 60, scope = 'global') {
    const key = this.getRateLimitKey(identifier, scope);
    const now = Date.now();
    const windowStart = now - (windowSeconds * 1000);

    try {
      const multi = this.redis.multi();
      
      multi.zremrangebyscore(key, 0, windowStart);
      multi.zadd(key, now, `${now}-${Math.random()}`);
      multi.zcard(key);
      multi.expire(key, windowSeconds * 2);

      const results = await multi.exec();
      
      const currentCount = results[2][1];
      const remaining = Math.max(0, limit - currentCount);
      const isAllowed = currentCount <= limit;

      return {
        allowed: isAllowed,
        limit,
        remaining,
        resetAt: new Date(now + (windowSeconds * 1000)),
        retryAfter: isAllowed ? null : windowSeconds
      };
    } catch (err) {
      this.logger.error({ err, key }, 'Rate limit check failed');
      return {
        allowed: true,
        limit,
        remaining: limit,
        resetAt: new Date(now + (windowSeconds * 1000)),
        retryAfter: null
      };
    }
  }

  async checkQuota(apiKeyId, monthlyQuota) {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const key = this.getQuotaKey(apiKeyId, period);

    try {
      const currentUsage = await this.redis.get(key);
      const used = currentUsage ? parseInt(currentUsage, 10) : 0;

      if (used >= monthlyQuota) {
        return {
          allowed: false,
          used,
          limit: monthlyQuota,
          remaining: 0,
          resetAt: periodEnd
        };
      }

      await this.redis.incr(key);
      await this.redis.expireat(key, Math.floor(periodEnd.getTime() / 1000));

      await this.updateQuotaUsageInDb(apiKeyId, periodStart, periodEnd, used + 1);

      return {
        allowed: true,
        used: used + 1,
        limit: monthlyQuota,
        remaining: monthlyQuota - used - 1,
        resetAt: periodEnd
      };
    } catch (err) {
      this.logger.error({ err, apiKeyId }, 'Quota check failed');
      return {
        allowed: true,
        used: 0,
        limit: monthlyQuota,
        remaining: monthlyQuota,
        resetAt: periodEnd
      };
    }
  }

  async updateQuotaUsageInDb(apiKeyId, periodStart, periodEnd, quotaUsed) {
    try {
      await this.db.query(
        `INSERT INTO api_key_usage (api_key_id, period_start, period_end, quota_used, request_count, last_request_at)
         VALUES ($1, $2, $3, $4, $4, CURRENT_TIMESTAMP)
         ON CONFLICT (api_key_id, period_start) 
         DO UPDATE SET 
           quota_used = $4,
           request_count = $4,
           last_request_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP`,
        [apiKeyId, periodStart, periodEnd, quotaUsed]
      );
    } catch (err) {
      this.logger.error({ err, apiKeyId }, 'Failed to update quota in database');
    }
  }

  async logRateLimitViolation(apiKeyId, ipAddress, path) {
    const now = new Date();
    const windowStart = new Date(now.getTime() - 60000);

    try {
      await this.db.query(
        `INSERT INTO rate_limit_violations (api_key_id, ip_address, path, window_start, violation_count)
         VALUES ($1, $2, $3, $4, 1)`,
        [apiKeyId, ipAddress, path, windowStart]
      );
    } catch (err) {
      this.logger.error({ err }, 'Failed to log rate limit violation');
    }
  }

  async checkAndNotifyQuota(apiKeyId, quotaUsed, quotaLimit, periodStart, periodEnd) {
    const percentage = (quotaUsed / quotaLimit) * 100;
    let notificationType = null;

    if (percentage >= 100) {
      notificationType = '100_percent';
    } else if (percentage >= 80) {
      notificationType = '80_percent';
    }

    if (!notificationType) {
      return;
    }

    try {
      const existing = await this.db.query(
        `SELECT id FROM quota_notifications
         WHERE api_key_id = $1 
           AND notification_type = $2
           AND period_start = $3
           AND period_end = $4`,
        [apiKeyId, notificationType, periodStart, periodEnd]
      );

      if (existing.rows.length === 0) {
        await this.db.query(
          `INSERT INTO quota_notifications 
           (api_key_id, notification_type, quota_used, quota_limit, period_start, period_end, notification_sent)
           VALUES ($1, $2, $3, $4, $5, $6, false)`,
          [apiKeyId, notificationType, quotaUsed, quotaLimit, periodStart, periodEnd]
        );

        this.logger.info({ apiKeyId, notificationType, percentage }, 'Quota notification triggered');
      }
    } catch (err) {
      this.logger.error({ err }, 'Failed to log quota notification');
    }
  }

  getEndpointRateLimit(path) {
    const overrides = config.rateLimiting.endpointOverrides;
    for (const [pattern, limits] of Object.entries(overrides)) {
      if (path.startsWith(pattern)) {
        return limits.perMinute;
      }
    }
    return null;
  }
}
