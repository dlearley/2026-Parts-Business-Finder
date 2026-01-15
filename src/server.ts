import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { config } from './config';
import { logger } from './utils/logger';
import routes from './api/routes';
import { elasticsearchClient } from './elasticsearch/client';
import { indexManager } from './elasticsearch/index-manager';
import { indexingQueue } from './cdc/indexing-queue';
import { replicationStream } from './cdc/replication-stream';
import { searchCache } from './search/search-cache';
import { searchAnalytics } from './search/search-analytics';

class Server {
  private app: express.Application;

  constructor() {
    this.app = express();
    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private initializeMiddleware(): void {
    this.app.use(helmet());
    this.app.use(cors());
    this.app.use(compression());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    this.app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info('Request completed', {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          duration,
        });
      });
      next();
    });
  }

  private initializeRoutes(): void {
    this.app.use('/api/v1', routes);

    this.app.get('/health', async (req, res) => {
      const esConnected = await elasticsearchClient.checkConnection();
      const cacheStatus = await searchCache.getRedisInfo();

      res.json({
        status: 'healthy',
        elasticsearch: esConnected ? 'connected' : 'disconnected',
        cache: cacheStatus ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      });
    });

    this.app.get('/', (req, res) => {
      res.json({
        name: '2026 Parts Business Finder - Search Service',
        version: '1.0.0',
        description: 'Full-text search infrastructure with Elasticsearch, CDC, and advanced ranking',
        endpoints: {
          search: '/api/v1/search',
          suggestions: '/api/v1/search/suggestions',
          completions: '/api/v1/search/completions',
          facets: '/api/v1/search/facets',
          trending: '/api/v1/search/trending',
          similar: '/api/v1/search/similar/:id',
          geo: '/api/v1/search/geo',
          health: '/health',
        },
      });
    });

    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not found',
        path: req.path,
      });
    });
  }

  private initializeErrorHandling(): void {
    this.app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      logger.error('Unhandled error', {
        error: err.message,
        stack: err.stack,
        path: req.path,
        method: req.method,
      });

      res.status(500).json({
        error: 'Internal server error',
        message: config.app.env === 'development' ? err.message : undefined,
      });
    });
  }

  public async start(): Promise<void> {
    try {
      logger.info('Starting search service...', {
        env: config.app.env,
        port: config.app.port,
      });

      await elasticsearchClient.checkConnection();

      await searchCache.initialize();

      await indexingQueue.initialize();

      const indexSuccess = await indexManager.initializeAllIndexes();
      if (!indexSuccess) {
        logger.warn('Some indexes failed to initialize');
      }

      await this.startCDC();

      await searchCache.warmCache('parts');

      this.app.listen(config.app.port, () => {
        logger.info('Search service started successfully', {
          port: config.app.port,
          env: config.app.env,
        });
      });
    } catch (error) {
      logger.error('Failed to start search service', { error });
      throw error;
    }
  }

  private async startCDC(): Promise<void> {
    try {
      await replicationStream.start();
      logger.info('CDC replication started');
    } catch (error) {
      logger.warn('Failed to start CDC replication (may not be available)', { error });
    }
  }

  public async stop(): Promise<void> {
    logger.info('Stopping search service...');

    try {
      await replicationStream.stop();
      await indexingQueue.close();
      await searchCache.close();
      await searchAnalytics.close();
      await elasticsearchClient.close();

      logger.info('Search service stopped successfully');
    } catch (error) {
      logger.error('Error stopping search service', { error });
      throw error;
    }
  }
}

const server = new Server();

if (require.main === module) {
  server.start().catch((error) => {
    logger.error('Fatal error starting server', { error });
    process.exit(1);
  });

  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, shutting down gracefully');
    await server.stop();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    logger.info('SIGINT received, shutting down gracefully');
    await server.stop();
    process.exit(0);
  });
}

export { server };
