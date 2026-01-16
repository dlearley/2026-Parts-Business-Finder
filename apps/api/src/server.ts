import express from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import { StatusCodes } from 'http-status-codes';

import { config } from './config/app.config';
import { logger } from './utils/logger';
import { prisma } from '@pbf/database';

import routes from './routes';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { securityHeadersMiddleware } from './middleware/security-headers.middleware';
import { AuthService } from './services/auth.service';
import { ApiKeyService } from './services/api-key.service';

export const app = express();

// Trust proxy (for rate limiting behind reverse proxy)
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https:"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https:"],
      fontSrc: ["'self'", "https:", "data:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  dnsPrefetchControl: true,
  frameguard: { action: 'deny' },
  hidePoweredBy: true,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: false,
  referrerPolicy: { policy: "no-referrer" },
  xssFilter: true,
}));

// CORS
app.use(cors({
  origin: config.cors.corsOrigin,
  credentials: config.cors.corsCredentials,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-API-Key',
    'X-Request-ID',
    'Origin',
    'Accept',
  ],
  exposedHeaders: ['X-Total-Count'],
  maxAge: 86400,
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression
app.use(compression());

// Remove sensitive headers
app.use((req, res, next) => {
  res.removeHeader('X-Powered-By');
  res.removeHeader('Server');
  res.removeHeader('x-powered-by');
  next();
});

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
  });

  next();
});

// Add request ID for tracing
app.use((req, res, next) => {
  const requestId = require('crypto').randomUUID();
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
});

// Mount routes
app.use('/api/v1', routes);

// Health check
app.get('/health', (req, res) => {
  res.status(StatusCodes.OK).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  });
});

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server function
export async function startServer(): Promise<void> {
  try {
    // Test database connection
    await prisma.$connect();
    logger.info('Database connected successfully');

    // Load token blacklist from database
    const authService = AuthService.getInstance();
    await authService.loadBlacklistFromDatabase();
    logger.info('Token blacklist loaded');

    // Load API keys to cache
    const apiKeyService = ApiKeyService.getInstance();
    await apiKeyService.loadAllApiKeysToCache();
    logger.info('API keys loaded to cache');

    // Start Express server
    const server = app.listen(config.server.port, config.server.host, () => {
      logger.info('Server started', {
        host: config.server.host,
        port: config.server.port,
        environment: config.server.nodeEnv,
      });
      
      console.log(`
🚀 Server running on http://${config.server.host}:${config.server.port}
📊 Environment: ${config.server.nodeEnv}
🔐 Authentication: JWT + API Keys
📊 Database: PostgreSQL (Prisma)
📚 API Docs: http://localhost:${config.server.port}/api/v1/docs (when implemented)
      `);
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully`);
      
      server.close(() => {
        logger.info('HTTP server closed');
        
        prisma.$disconnect()
          .then(() => {
            logger.info('Database connection closed');
            process.exit(0);
          })
          .catch((err) => {
            logger.error('Error closing database connection', { error: err.message });
            process.exit(1);
          });
      });

      // Force close after 30 seconds
      setTimeout(() => {
        logger.warn('Forcefully shutting down');
        process.exit(1);
      }, 30000);
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  } catch (error) {
    logger.error('Failed to start server', {
      error: error.message,
      stack: error.stack,
    });
    
    console.error('❌ Server failed to start:', error.message);
    process.exit(1);
  }
}

// Auto-start if called directly
if (require.main === module) {
  startServer();
}

export default app;
