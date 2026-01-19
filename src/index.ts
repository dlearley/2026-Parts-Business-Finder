import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { db } from './database/connection';
import { redis } from './cache/redis';
import { Logger } from './utils/logger';
import { alertService } from './services/alert.service';
import { reportService } from './services/report.service';
import { metricsService } from './services/metrics.service';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { optionalAuth } from './middleware/auth.middleware';

// Routes
import eventsRoutes from './routes/events.routes';
import metricsRoutes from './routes/metrics.routes';
import dashboardsRoutes from './routes/dashboards.routes';
import funnelsRoutes from './routes/funnels.routes';
import cohortsRoutes from './routes/cohorts.routes';
import alertsRoutes from './routes/alerts.routes';
import crmRoutes from './routes/crm.routes';
import reportsRoutes from './routes/reports.routes';

const app: Application = express();
const PORT = process.env.PORT || 3000;
const API_PREFIX = process.env.API_PREFIX || '/api/v1';

// Security middleware
app.use(helmet());

// CORS
app.use(cors());

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  message: {
    success: false,
    error: 'Too many requests, please try again later',
  },
});

app.use(API_PREFIX, limiter);

// Request logging
app.use((req: Request, res: Response, next) => {
  Logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });
  next();
});

// Health check
app.get('/health', async (req: Request, res: Response) => {
  try {
    const [dbHealth, redisHealth] = await Promise.all([
      db.healthCheck(),
      redis.healthCheck(),
    ]);

    res.json({
      success: true,
      data: {
        status: 'healthy',
        database: dbHealth ? 'connected' : 'disconnected',
        cache: redisHealth ? 'connected' : 'disconnected',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      error: 'Service unhealthy',
    });
  }
});

// API Routes
app.use(`${API_PREFIX}/analytics`, optionalAuth, eventsRoutes);
app.use(`${API_PREFIX}/analytics`, metricsRoutes);
app.use(`${API_PREFIX}/analytics`, dashboardsRoutes);
app.use(`${API_PREFIX}/analytics`, funnelsRoutes);
app.use(`${API_PREFIX}/analytics`, cohortsRoutes);
app.use(`${API_PREFIX}/analytics`, alertsRoutes);
app.use(`${API_PREFIX}/analytics`, crmRoutes);
app.use(`${API_PREFIX}/analytics`, reportsRoutes);

// 404 handler
app.use(notFoundHandler);

// Error handler
app.use(errorHandler);

// Server startup
async function startServer() {
  try {
    // Connect to Redis
    Logger.info('Connecting to Redis...');
    await redis.connect();
    Logger.info('Redis connected successfully');

    // Connect to database
    Logger.info('Connecting to database...');
    const dbConnected = await db.healthCheck();
    if (!dbConnected) {
      throw new Error('Failed to connect to database');
    }
    Logger.info('Database connected successfully');

    // Start background services
    Logger.info('Starting background services...');
    await alertService.startAllActiveAlerts();
    await reportService.startAllActiveReports();
    Logger.info('Background services started');

    // Start server
    app.listen(PORT, () => {
      Logger.info(`Analytics service started on port ${PORT}`);
      Logger.info(`API available at http://localhost:${PORT}${API_PREFIX}`);
      Logger.info(`Health check available at http://localhost:${PORT}/health`);
    });
  } catch (error) {
    Logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  Logger.info('SIGTERM received, shutting down gracefully...');
  await redis.disconnect();
  await db.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  Logger.info('SIGINT received, shutting down gracefully...');
  await redis.disconnect();
  await db.close();
  process.exit(0);
});

// Start the server
startServer();

export default app;
