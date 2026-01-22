import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import cors from 'cors';
import { createServer } from 'http';
import { promisify } from 'util';

import MultiLayerCacheService from './services/cache-service';
import QueueService, { createQueueWorkers } from './services/queue-service';
import circuitBreakerManager from './middleware/circuit-breaker';
import RateLimiterMiddleware from './middleware/rate-limiter';

import { RedisClusterConfig, CacheOptimization } from './types';

const app = express();
const PORT = process.env.PORT || 3000;

const redisConfig: RedisClusterConfig = {
  nodes: [
    { host: process.env.REDIS_HOST || 'localhost', port: parseInt(process.env.REDIS_PORT || '6379') }
  ],
  options: {
    redisOptions: {
      password: process.env.REDIS_PASSWORD,
      tls: process.env.REDIS_TLS === 'true'
    },
    maxRedirections: 16,
    retryDelayOnFailover: 100,
    retryDelayOnClusterDown: 300
  }
};

const cacheOptimization: CacheOptimization = {
  poolSize: 50,
  pipelineSize: 100,
  compression: {
    enabled: true,
    threshold: 1024
  },
  distribution: 'consistent-hash',
  replication: {
    factor: 3,
    writeConcern: 'quorum'
  }
};

const cacheService = new MultiLayerCacheService(redisConfig, cacheOptimization);
const queueService = new QueueService({
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000
    },
    removeOnComplete: 100,
    removeOnFail: 1000
  }
});

createQueueWorkers(queueService);

const rateLimiter = new RateLimiterMiddleware({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD
});

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(rateLimiter.getGlobalLimiter());

app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.path} - ${res.statusCode} - ${duration}ms`);
  });
  next();
});

app.get('/health', async (req: Request, res: Response) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      cache: 'connected',
      queue: 'connected'
    },
    metrics: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cache: cacheService.getMetrics()
    }
  };
  
  res.json(health);
});

app.get('/version', (req: Request, res: Response) => {
  res.json({
    version: '1.0.0',
    name: 'Parts Finder 2026',
    environment: process.env.NODE_ENV || 'development'
  });
});

app.get('/api/leads', async (req: Request, res: Response) => {
  try {
    const cacheKey = 'leads:recent:100';
    let leads = await cacheService.get(cacheKey);
    
    if (!leads) {
      leads = Array.from({ length: 100 }, (_, i) => ({
        id: i + 1,
        name: `Lead ${i + 1}`,
        email: `lead${i + 1}@example.com`,
        status: 'active',
        createdAt: new Date().toISOString()
      }));
      
      await cacheService.set(cacheKey, leads, 300);
    }
    
    res.json({
      success: true,
      data: leads,
      cached: !!leads
    });
  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

app.post('/api/leads', async (req: Request, res: Response) => {
  try {
    const lead = {
      id: Date.now(),
      ...req.body,
      createdAt: new Date().toISOString()
    };
    
    await queueService.addJob('email', {
      type: 'welcome',
      email: lead.email,
      name: lead.name
    });
    
    res.status(201).json({
      success: true,
      data: lead
    });
  } catch (error) {
    console.error('Error creating lead:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

app.get('/api/deals', async (req: Request, res: Response) => {
  try {
    const deals = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      title: `Deal ${i + 1}`,
      value: Math.floor(Math.random() * 100000),
      stage: ['new', 'qualified', 'proposal', 'closed'][Math.floor(Math.random() * 4)],
      createdAt: new Date().toISOString()
    }));
    
    res.json({
      success: true,
      data: deals
    });
  } catch (error) {
    console.error('Error fetching deals:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

app.get('/api/search', async (req: Request, res: Response) => {
  try {
    const query = req.query.q as string || '';
    const cacheKey = `search:${query}`;
    
    let results = await cacheService.get(cacheKey);
    
    if (!results) {
      await promisify(setTimeout)(200);
      
      results = Array.from({ length: 20 }, (_, i) => ({
        id: i + 1,
        title: `Result ${i + 1} for "${query}"`,
        description: `This is a search result matching ${query}`,
        relevance: Math.random()
      }));
      
      await cacheService.set(cacheKey, results, 600);
    }
    
    res.json({
      success: true,
      query,
      data: results,
      cached: !!results
    });
  } catch (error) {
    console.error('Error searching:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

app.get('/metrics', (req: Request, res: Response) => {
  const metrics = {
    cache: cacheService.getMetrics(),
    circuitBreakers: circuitBreakerManager.getAllStats(),
    process: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage()
    }
  };
  
  res.json(metrics);
});

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const server = createServer(app);

const gracefulShutdown = async () => {
  console.log('Received shutdown signal, closing gracefully...');
  
  server.close(async () => {
    console.log('HTTP server closed');
    
    await cacheService.close();
    await queueService.close();
    await rateLimiter.close();
    circuitBreakerManager.shutdown();
    
    console.log('All connections closed');
    process.exit(0);
  });
  
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

server.listen(PORT, () => {
  console.log(`Parts Finder 2026 API listening on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

export default app;
