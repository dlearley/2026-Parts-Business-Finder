import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { loggerService } from '../services/logger.service.js';

// General API rate limiter
const generalLimiter = rateLimit({
  windowMs: 60000, // 1 minute
  max: parseInt(process.env.RATE_LIMIT_MAX || '100'), // limit each IP to 100 requests per windowMs
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later.',
      statusCode: 429
    }
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req: Request, res: Response) => {
    loggerService.warn('Rate limit exceeded', {
      requestId: req.id,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      url: req.url,
      method: req.method
    });
    
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later.',
        statusCode: 429,
        requestId: req.id
      },
      metadata: {
        requestId: req.id,
        timestamp: new Date().toISOString()
      }
    });
  },
  keyGenerator: (req: Request): string => {
    return req.ip || 'unknown';
  },
  skip: (req: Request): boolean => {
    // Skip rate limiting for health checks
    if (req.path === '/health' || req.path === '/health/live' || req.path === '/health/ready') {
      return true;
    }
    return false;
  }
});

/**
 * Rate limiting middleware
 */
export const rateLimitMiddleware = generalLimiter;