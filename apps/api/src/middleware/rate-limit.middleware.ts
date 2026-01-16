import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { config } from '../config/app.config';
import { logger } from '../utils/logger';

export class RateLimitMiddleware {
  private static instance: RateLimitMiddleware;

  private constructor() {}

  public static getInstance(): RateLimitMiddleware {
    if (!RateLimitMiddleware.instance) {
      RateLimitMiddleware.instance = new RateLimitMiddleware();
    }
    return RateLimitMiddleware.instance;
  }

  /**
   * Generic rate limiter for API endpoints
   */
  createApiRateLimiter() {
    return rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.max,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => {
        // Skip rate limiting for health checks
        return req.path.includes('/health');
      },
      handler: (req: Request, res: Response) => {
        logger.warn('Rate limit exceeded', {
          ip: req.ip,
          path: req.path,
          method: req.method,
        });

        res.status(StatusCodes.TOO_MANY_REQUESTS).json({
          error: 'Too many requests',
          message: `Too many requests from this IP. Please try again in ${Math.ceil(config.rateLimit.windowMs / 1000 / 60)} minutes.`,
        });
      },
      keyGenerator: (req: Request) => {
        // Use IP address as key
        return req.ip || 'unknown';
      },
    });
  }

  /**
   * Rate limiter specifically for authentication endpoints (login, register, etc.)
   * Stricter limits to prevent brute force attacks
   */
  createAuthRateLimiter() {
    return rateLimit({
      windowMs: config.rateLimit.authWindowMs, // 15 minutes
      max: config.rateLimit.authMax, // 5 requests
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => {
        // Don't skip auth rate limiting
        return false;
      },
      handler: (req: Request, res: Response) => {
        logger.warn('Authentication rate limit exceeded', {
          ip: req.ip,
          path: req.path,
          method: req.method,
        });

        res.status(StatusCodes.TOO_MANY_REQUESTS).json({
          error: 'Too many authentication attempts',
          message: 'Too many authentication attempts. Please try again in 15 minutes.',
        });
      },
      keyGenerator: (req: Request) => {
        // For authentication endpoints, use either:
        // 1. IP address + email (for login)
        // 2. Just IP (for registration)
        const email = (req.body?.email as string) || '';
        const key = email ? `${req.ip}-${email}`.toLowerCase() : req.ip;
        return key || 'unknown';
      },
    });
  }

  /**
   * Rate limiter for token refresh endpoints
   * Less strict than auth but still prevents abuse
   */
  createRefreshRateLimiter() {
    return rateLimit({
      windowMs: config.rateLimit.refreshWindowMs, // 1 hour
      max: config.rateLimit.refreshMax, // 60 requests
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req: Request, res: Response) => {
        logger.warn('Refresh token rate limit exceeded', {
          ip: req.ip,
          path: req.path,
          method: req.method,
        });

        res.status(StatusCodes.TOO_MANY_REQUESTS).json({
          error: 'Too many token refresh attempts',
          message: 'Too many token refresh attempts. Please try again later.',
        });
      },
    });
  }

  /**
   * Rate limiter for password reset endpoints
   * Similar strictness to auth rate limiter
   */
  createPasswordResetRateLimiter() {
    return rateLimit({
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 3, // 3 attempts per hour
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req: Request, res: Response) => {
        logger.warn('Password reset rate limit exceeded', {
          ip: req.ip,
          path: req.path,
          method: req.method,
        });

        res.status(StatusCodes.TOO_MANY_REQUESTS).json({
          error: 'Too many password reset attempts',
          message: 'Too many password reset attempts. Please try again in 1 hour.',
        });
      },
      keyGenerator: (req: Request) => {
        const email = (req.body?.email as string) || '';
        const key = email ? `${req.ip}-${email}`.toLowerCase() : req.ip;
        return key || 'unknown';
      },
    });
  }

  /**
   * Rate limiter for API keys (per key basis)
   */
  createApiKeyRateLimiter(apiKeyId: string, rateLimitPerMinute: number) {
    return rateLimit({
      windowMs: 60 * 1000, // 1 minute
      max: rateLimitPerMinute,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req: Request, res: Response) => {
        logger.warn('API key rate limit exceeded', {
          apiKeyId,
          ip: req.ip,
          path: req.path,
          method: req.method,
        });

        res.status(StatusCodes.TOO_MANY_REQUESTS).json({
          error: 'Rate limit exceeded',
          message: `API key rate limit exceeded. Limit: ${rateLimitPerMinute} requests per minute.`,
        });
      },
      keyGenerator: () => apiKeyId,
      skip: () => false,
    });
  }

  /**
   * Combined rate limiter that applies multiple rate limits
   * Return the most restrictive one
   */
  createCombinedRateLimiter(options: {
    windowMs: number;
    max: number;
    keyGenerator?: (req: Request) => string;
    handler?: (req: Request, res: Response) => void;
  }) {
    const limiter = rateLimit({
      windowMs: options.windowMs,
      max: options.max,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: options.keyGenerator || ((req: Request) => req.ip || 'unknown'),
      handler: options.handler || ((req: Request, res: Response) => {
        res.status(StatusCodes.TOO_MANY_REQUESTS).json({
          error: 'Too many requests',
          message: 'Too many requests. Please try again later.',
        });
      }),
    });

    return limiter;
  }
}

// Export singleton instance
export const rateLimitMiddleware = RateLimitMiddleware.getInstance();
