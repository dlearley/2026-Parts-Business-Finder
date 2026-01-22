import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import Redis from 'ioredis';
import { Request, Response, NextFunction } from 'express';
import { globalRateLimitConfig, endpointRateLimits, tierBasedLimits } from '../../config/rate-limiter';

export class RateLimiterMiddleware {
  private redis: Redis;
  private globalLimiter: any;
  private endpointLimiters: Map<string, any>;

  constructor(redisConfig: { host: string; port: number; password?: string }) {
    this.redis = new Redis(redisConfig);
    this.endpointLimiters = new Map();
    this.initializeGlobalLimiter();
    this.initializeEndpointLimiters();
  }

  private initializeGlobalLimiter(): void {
    this.globalLimiter = rateLimit({
      ...globalRateLimitConfig,
      store: new RedisStore({
        sendCommand: (...args: string[]) => this.redis.call(...args)
      })
    });
  }

  private initializeEndpointLimiters(): void {
    Object.entries(endpointRateLimits).forEach(([endpoint, config]) => {
      const limiter = rateLimit({
        ...config,
        store: new RedisStore({
          sendCommand: (...args: string[]) => this.redis.call(...args),
          prefix: `rl:${endpoint}:`
        }),
        standardHeaders: true,
        legacyHeaders: false
      });
      this.endpointLimiters.set(endpoint, limiter);
    });
  }

  getGlobalLimiter() {
    return this.globalLimiter;
  }

  getEndpointLimiter(endpoint: string) {
    return this.endpointLimiters.get(endpoint);
  }

  tierBasedLimiter(tier: 'free' | 'pro' | 'enterprise') {
    const limits = tierBasedLimits[tier];
    
    return rateLimit({
      windowMs: 60 * 1000,
      max: limits.perMinute,
      message: `Rate limit exceeded for ${tier} tier`,
      store: new RedisStore({
        sendCommand: (...args: string[]) => this.redis.call(...args),
        prefix: `rl:tier:${tier}:`
      }),
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req: Request, res: Response) => {
        res.status(429).json({
          error: 'Too Many Requests',
          message: `Rate limit exceeded for ${tier} tier`,
          limit: limits.perMinute,
          retryAfter: 60
        });
      }
    });
  }

  async checkUserTier(req: Request, res: Response, next: NextFunction): Promise<void> {
    const userId = (req as any).user?.id;
    const userTier = (req as any).user?.tier || 'free';

    const tierLimiter = this.tierBasedLimiter(userTier);
    tierLimiter(req, res, next);
  }

  adaptiveThrottling(systemLoad: () => number) {
    return async (req: Request, res: Response, next: NextFunction) => {
      const load = systemLoad();
      
      if (load > 90) {
        return res.status(503).json({
          error: 'Service Unavailable',
          message: 'System under heavy load, please retry later',
          retryAfter: 30
        });
      }

      if (load > 80) {
        const delay = Math.floor((load - 80) * 10);
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      next();
    };
  }

  priorityQueue(getPriority: (req: Request) => number) {
    const requestQueue: Array<{
      req: Request;
      res: Response;
      next: NextFunction;
      priority: number;
      timestamp: number;
    }> = [];

    let processing = false;

    const processQueue = async () => {
      if (processing || requestQueue.length === 0) return;
      
      processing = true;
      requestQueue.sort((a, b) => {
        if (a.priority !== b.priority) {
          return a.priority - b.priority;
        }
        return a.timestamp - b.timestamp;
      });

      const item = requestQueue.shift()!;
      item.next();
      processing = false;

      if (requestQueue.length > 0) {
        setImmediate(processQueue);
      }
    };

    return (req: Request, res: Response, next: NextFunction) => {
      const priority = getPriority(req);
      
      if (priority === 1 || requestQueue.length === 0) {
        return next();
      }

      requestQueue.push({
        req,
        res,
        next,
        priority,
        timestamp: Date.now()
      });

      processQueue();
    };
  }

  async getStats(): Promise<{
    global: any;
    endpoints: Record<string, any>;
  }> {
    const keys = await this.redis.keys('rl:*');
    const stats: Record<string, any> = {};

    for (const key of keys) {
      const value = await this.redis.get(key);
      stats[key] = value;
    }

    return {
      global: stats,
      endpoints: Object.fromEntries(this.endpointLimiters.entries())
    };
  }

  async resetLimits(pattern: string = '*'): Promise<void> {
    const keys = await this.redis.keys(`rl:${pattern}`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}

export default RateLimiterMiddleware;
