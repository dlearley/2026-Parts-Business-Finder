import { RateLimiterConfig } from '../src/types';

export const rateLimiterConfig: RateLimiterConfig = {
  capacity: 1000,
  refillRate: 1000 / 60,
  perUser: {
    '/api/leads': 100,
    '/api/deals': 50,
    '/api/search': 200,
    '/api/reports': 30,
    '/api/analytics': 40
  },
  byTier: {
    free: 100,
    pro: 1000,
    enterprise: 10000
  }
};

export const globalRateLimitConfig = {
  windowMs: 60 * 1000,
  max: 1000,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
  keyGenerator: (req: any) => {
    return req.ip || req.headers['x-forwarded-for'] || 'unknown';
  },
  handler: (req: any, res: any) => {
    res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded',
      retryAfter: 60
    });
  }
};

export const endpointRateLimits = {
  '/api/leads': {
    windowMs: 60 * 1000,
    max: 100,
    message: 'Too many lead requests'
  },
  '/api/deals': {
    windowMs: 60 * 1000,
    max: 50,
    message: 'Too many deal requests'
  },
  '/api/search': {
    windowMs: 60 * 1000,
    max: 200,
    message: 'Too many search requests'
  },
  '/api/reports': {
    windowMs: 60 * 1000,
    max: 30,
    message: 'Too many report requests'
  }
};

export const tierBasedLimits = {
  free: {
    daily: 1000,
    hourly: 100,
    perMinute: 10
  },
  pro: {
    daily: 100000,
    hourly: 10000,
    perMinute: 1000
  },
  enterprise: {
    daily: 1000000,
    hourly: 100000,
    perMinute: 10000
  }
};

export default rateLimiterConfig;
