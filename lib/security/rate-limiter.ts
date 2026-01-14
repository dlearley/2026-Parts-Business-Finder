import { RateLimiterMemory, RateLimiterRedis } from 'rate-limiter-flexible';
import { AuditService } from '@/lib/services/audit.service';
import { AuditEventType } from '@/types/auth/permissions.types';

interface RateLimitConfig {
  points: number;
  duration: number;
  blockDuration?: number;
}

const RATE_LIMITS: Record<string, RateLimitConfig> = {
  login: {
    points: 5,
    duration: 60,
    blockDuration: 900,
  },
  register: {
    points: 3,
    duration: 60,
    blockDuration: 600,
  },
  passwordReset: {
    points: 3,
    duration: 3600,
    blockDuration: 7200,
  },
  api: {
    points: 100,
    duration: 60,
  },
  strictApi: {
    points: 20,
    duration: 60,
  },
  upload: {
    points: 10,
    duration: 60,
  },
};

export class RateLimiterService {
  private static limiters: Map<string, RateLimiterMemory> = new Map();
  private static ipLimiters: Map<string, RateLimiterMemory> = new Map();

  private static getLimiter(key: string, config: RateLimitConfig): RateLimiterMemory {
    if (!RateLimiterService.limiters.has(key)) {
      RateLimiterService.limiters.set(
        key,
        new RateLimiterMemory({
          points: config.points,
          duration: config.duration,
          blockDuration: config.blockDuration,
        }),
      );
    }
    return RateLimiterService.limiters.get(key)!;
  }

  private static getIpLimiter(ipAddress: string, config: RateLimitConfig): RateLimiterMemory {
    const limiterKey = `${ipAddress}_${config.points}_${config.duration}`;

    if (!RateLimiterService.ipLimiters.has(limiterKey)) {
      RateLimiterService.ipLimiters.set(
        limiterKey,
        new RateLimiterMemory({
          points: config.points,
          duration: config.duration,
          blockDuration: config.blockDuration,
        }),
      );
    }
    return RateLimiterService.ipLimiters.get(limiterKey)!;
  }

  static async consumeLoginRateLimit(email: string, ipAddress: string): Promise<{ success: boolean; remaining: number }> {
    const config = RATE_LIMITS.login;
    const emailLimiter = RateLimiterService.getLimiter(`login_${email}`, config);
    const ipLimiter = RateLimiterService.getIpLimiter(ipAddress, config);

    try {
      await emailLimiter.consume(email);
      await ipLimiter.consume(ipAddress);

      return { success: true, remaining: emailLimiter.points };
    } catch (rej: any) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
        resource: 'login',
        action: 'rate_limit_exceeded',
        ipAddress,
        details: {
          email,
          remainingMs: rej.msBeforeNext,
        },
        success: false,
        errorMessage: 'Too many login attempts',
      });

      return { success: false, remaining: 0 };
    }
  }

  static async consumeRegisterRateLimit(email: string, ipAddress: string): Promise<{ success: boolean; remaining: number }> {
    const config = RATE_LIMITS.register;
    const emailLimiter = RateLimiterService.getLimiter(`register_${email}`, config);
    const ipLimiter = RateLimiterService.getIpLimiter(ipAddress, config);

    try {
      await emailLimiter.consume(email);
      await ipLimiter.consume(ipAddress);

      return { success: true, remaining: emailLimiter.points };
    } catch (rej: any) {
      await AuditService.logAuditEvent({
        eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
        resource: 'register',
        action: 'rate_limit_exceeded',
        ipAddress,
        details: {
          email,
          remainingMs: rej.msBeforeNext,
        },
        success: false,
        errorMessage: 'Too many registration attempts',
      });

      return { success: false, remaining: 0 };
    }
  }

  static async consumePasswordResetRateLimit(email: string, ipAddress: string): Promise<{ success: boolean; remaining: number }> {
    const config = RATE_LIMITS.passwordReset;
    const emailLimiter = RateLimiterService.getLimiter(`password_reset_${email}`, config);
    const ipLimiter = RateLimiterService.getIpLimiter(ipAddress, config);

    try {
      await emailLimiter.consume(email);
      await ipLimiter.consume(ipAddress);

      return { success: true, remaining: emailLimiter.points };
    } catch (rej: any) {
      return { success: false, remaining: 0 };
    }
  }

  static async consumeApiRateLimit(userId: string | null, ipAddress: string, endpointType: 'api' | 'strictApi' | 'upload' = 'api'): Promise<{ success: boolean; remaining: number }> {
    const config = RATE_LIMITS[endpointType];
    const ipLimiter = RateLimiterService.getIpLimiter(ipAddress, config);

    try {
      await ipLimiter.consume(ipAddress);

      if (userId) {
        const userLimiter = RateLimiterService.getLimiter(`api_${userId}`, config);
        await userLimiter.consume(userId);
        return { success: true, remaining: userLimiter.points };
      }

      return { success: true, remaining: ipLimiter.points };
    } catch (rej: any) {
      return { success: false, remaining: 0 };
    }
  }

  static async checkLoginRateLimit(email: string, ipAddress: string): Promise<{ allowed: boolean; remaining: number; resetTime?: Date }> {
    const config = RATE_LIMITS.login;
    const emailLimiter = RateLimiterService.getLimiter(`login_${email}`, config);
    const ipLimiter = RateLimiterService.getIpLimiter(ipAddress, config);

    const emailRes = await emailLimiter.get(email);
    const ipRes = await ipLimiter.get(ipAddress);

    const remaining = Math.min(emailRes?.remainingPoints ?? config.points, ipRes?.remainingPoints ?? config.points);

    return {
      allowed: remaining > 0,
      remaining,
      resetTime: emailRes?.msBeforeNext ? new Date(Date.now() + emailRes.msBeforeNext) : undefined,
    };
  }

  static async getRemainingPoints(key: string, config: RateLimitConfig): Promise<number> {
    const limiter = RateLimiterService.getLimiter(key, config);
    const res = await limiter.get(key);
    return res?.remainingPoints ?? config.points;
  }

  static async blockIpAddress(ipAddress: string, duration: number = 3600): Promise<void> {
    const config: RateLimitConfig = {
      points: 1,
      duration: duration,
      blockDuration: duration,
    };
    const limiter = RateLimiterService.getIpLimiter(ipAddress, config);
    await limiter.consume(ipAddress);

    await AuditService.logAuditEvent({
      eventType: AuditEventType.SUSPICIOUS_ACTIVITY,
      resource: 'ip_block',
      action: 'block',
      ipAddress,
      success: true,
      details: { duration },
    });
  }

  static async unblockIpAddress(ipAddress: string): Promise<void> {
    RateLimiterService.ipLimiters.forEach((limiter, key) => {
      if (key.startsWith(ipAddress)) {
        limiter.delete(ipAddress);
      }
    });
  }

  static clearAllLimiters(): void {
    RateLimiterService.limiters.clear();
    RateLimiterService.ipLimiters.clear();
  }

  static getRateLimitConfig(type: keyof typeof RATE_LIMITS): RateLimitConfig {
    return RATE_LIMITS[type];
  }

  static getAllRateLimitConfigs(): Record<string, RateLimitConfig> {
    return RATE_LIMITS;
  }

  static async getIpBlockedStatus(ipAddress: string): Promise<{ isBlocked: boolean; blockedUntil?: Date }> {
    const config = RATE_LIMITS.login;
    const limiter = RateLimiterService.getIpLimiter(ipAddress, config);

    try {
      const res = await limiter.get(ipAddress);
      if (res?.remainingPoints === 0 && res?.msBeforeNext) {
        return {
          isBlocked: true,
          blockedUntil: new Date(Date.now() + res.msBeforeNext),
        };
      }
      return { isBlocked: false };
    } catch {
      return { isBlocked: false };
    }
  }
}

export default RateLimiterService;
