import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import config from '@/config';
import { logger } from '@/observability/logging/logger';
import { healthChecker, getLiveness, getReadiness, getDetailedHealth, startHealthCheckScheduler } from '@/observability/health/health-checker';
import { startMetricsCollection, prometheusRegistry } from '@/observability/metrics/collector';
import { closeTracer } from '@/observability/tracing/tracer';
import { securityMiddleware, observabilityMiddleware, errorHandlingMiddleware } from '@/middleware';
import { alertingManager, sloManager } from '@/observability/alerting/manager';

// Import routes
import adminRoutes from '@/routes/admin';
import apiRoutes from '@/routes/api';
import healthRoutes from '@/routes/health';

class PartsFinderApp {
  private app: express.Application;
  private server: any;
  private io: SocketIOServer;

  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
    this.setupShutdownHandlers();
  }

  private setupMiddleware(): void {
    // Security and observability middleware
    this.app.use(...securityMiddleware());
    this.app.use(...observabilityMiddleware());

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Trust proxy (for rate limiting)
    this.app.set('trust proxy', 1);
  }

  private setupRoutes(): void {
    // Health check routes
    this.app.use('/health', healthRoutes);

    // Admin routes
    this.app.use('/admin', adminRoutes);

    // API routes
    this.app.use('/api/v1', apiRoutes);

    // Prometheus metrics endpoint
    this.app.get('/metrics', async (req, res) => {
      try {
        res.set('Content-Type', prometheusRegistry.contentType);
        const metrics = await prometheusRegistry.metrics();
        res.end(metrics);
      } catch (error) {
        logger.error('Failed to generate Prometheus metrics', { error: error.message });
        res.status(500).end('Failed to generate metrics');
      }
    });

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        name: 'Parts Business Finder API',
        version: '1.0.0',
        status: 'running',
        timestamp: new Date().toISOString(),
        documentation: '/api/v1/docs',
        health: '/health',
        metrics: '/metrics',
      });
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Route ${req.method} ${req.originalUrl} not found`,
          timestamp: new Date().toISOString(),
        },
      });
    });
  }

  private setupErrorHandling(): void {
    this.app.use(errorHandlingMiddleware());
  }

  private setupShutdownHandlers(): void {
    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}, starting graceful shutdown...`);

      try {
        // Close HTTP server
        if (this.server) {
          await new Promise((resolve) => {
            this.server.close(resolve);
          });
        }

        // Close WebSocket connections
        if (this.io) {
          this.io.close();
        }

        // Close tracer
        await closeTracer();

        logger.info('Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        logger.error('Error during graceful shutdown', { error: error.message });
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  }

  private setupAlerting(): void {
    // Define alert rules
    const alertRules = [
      {
        name: 'high_error_rate',
        description: 'Error rate exceeds 5%',
        severity: 'critical' as const,
        condition: 'api_error_rate',
        threshold: 5,
        duration: 30000, // 30 seconds
        service: 'api-gateway',
        enabled: true,
      },
      {
        name: 'high_latency',
        description: 'P95 latency exceeds 2 seconds',
        severity: 'high' as const,
        condition: 'api_latency_p95',
        threshold: 2000,
        duration: 60000, // 1 minute
        service: 'api-gateway',
        enabled: true,
      },
      {
        name: 'database_connection_high',
        description: 'Database connections above 80%',
        severity: 'medium' as const,
        condition: 'database_connections_percent',
        threshold: 80,
        duration: 120000, // 2 minutes
        service: 'database',
        enabled: true,
      },
      {
        name: 'cpu_usage_high',
        description: 'CPU usage above 80%',
        severity: 'medium' as const,
        condition: 'cpu_usage_percent',
        threshold: 80,
        duration: 300000, // 5 minutes
        service: 'infrastructure',
        enabled: true,
      },
    ];

    // Add alert rules to manager
    alertRules.forEach(rule => alertingManager.addAlertRule(rule));
  }

  private setupSLOs(): void {
    // Define SLO configurations
    const sloConfigs = [
      {
        service: 'api-gateway',
        name: 'availability',
        target: 99.95, // 99.95% uptime
        measurement: 'availability' as const,
        window: '24h' as const,
        burnRateAlerts: [
          {
            name: 'fast_burn',
            threshold: 10, // 10x faster than normal
            window: '1h',
          },
          {
            name: 'slow_burn',
            threshold: 2, // 2x faster than normal
            window: '6h',
          },
        ],
      },
      {
        service: 'api-gateway',
        name: 'latency',
        target: 95, // 95% of requests under 500ms
        measurement: 'latency' as const,
        window: '24h' as const,
      },
      {
        service: 'database',
        name: 'read_latency',
        target: 95, // 95% of reads under 100ms
        measurement: 'latency' as const,
        window: '24h' as const,
      },
    ];

    // Add SLO configurations
    sloConfigs.forEach(config => sloManager.addSLOConfig(config));
  }

  public async start(): Promise<void> {
    try {
      // Setup monitoring components
      this.setupAlerting();
      this.setupSLOs();

      // Start metrics collection
      startMetricsCollection();

      // Start health check scheduler
      startHealthCheckScheduler();

      // Start HTTP server
      this.server = createServer(this.app);
      this.io = new SocketIOServer(this.server, {
        cors: {
          origin: '*',
          methods: ['GET', 'POST'],
        },
      });

      // Start server
      this.server.listen(config.PORT, () => {
        logger.info('Parts Finder API server started', {
          port: config.PORT,
          environment: config.NODE_ENV,
          version: '1.0.0',
        });
      });

      // Handle server errors
      this.server.on('error', (error: Error) => {
        logger.error('Server error', { error: error.message });
        process.exit(1);
      });

      // Log initial health check
      const health = await healthChecker.performHealthCheck(true);
      logger.info('Initial health check completed', { status: health.status });
    } catch (error) {
      logger.error('Failed to start server', { error: error.message });
      process.exit(1);
    }
  }

  public getApp(): express.Application {
    return this.app;
  }
}

// Create and start application
const app = new PartsFinderApp();

// Start the server if this file is run directly
if (require.main === module) {
  app.start();
}

export default app;