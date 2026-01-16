import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { config } from '@pbf/config';
import { connectToDatabase, checkDatabaseHealth } from '@pbf/database';
import { ApiResponse, ErrorResponse } from '@pbf/types';

// Import routes (will be created in next steps)
import healthRoutes from './routes/health';
import authRoutes from './routes/auth';
import apiRoutes from './routes/api';

// Create Express application
const app: Application = express();

// Trust proxy (for rate limiting and IP detection)
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// CORS configuration
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, etc.)
    if (!origin) return callback(null, true);
    
    if (config.server.corsOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: config.server.rateLimit.windowMs,
  max: config.server.rateLimit.max,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', limiter);

// Body parsing middleware
app.use(express.json({ limit: config.server.bodyLimit }));
app.use(express.urlencoded({ extended: true, limit: config.server.bodyLimit }));

// Compression middleware
app.use(compression());

// Logging middleware
if (config.logging.format === 'json') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// Health check route
app.use('/health', healthRoutes);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/v1', apiRoutes);

// Welcome route
app.get('/', (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      name: '2026 Parts Business Finder API',
      version: '1.0.0',
      status: 'operational',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      documentation: '/api/docs',
    },
  };
  res.json(response);
});

// API documentation route
app.get('/api/docs', (req: Request, res: Response) => {
  const response: ApiResponse = {
    success: true,
    data: {
      title: '2026 Parts Business Finder API',
      version: '1.0.0',
      description: 'Production-grade Parts Business Finder API',
      baseUrl: req.protocol + '://' + req.get('host'),
      endpoints: {
        health: '/health',
        auth: {
          login: 'POST /api/auth/login',
          register: 'POST /api/auth/register',
          refresh: 'POST /api/auth/refresh',
          logout: 'POST /api/auth/logout',
        },
        businesses: {
          list: 'GET /api/v1/businesses',
          search: 'POST /api/v1/businesses/search',
          get: 'GET /api/v1/businesses/:id',
          create: 'POST /api/v1/businesses',
          update: 'PATCH /api/v1/businesses/:id',
          delete: 'DELETE /api/v1/businesses/:id',
        },
        parts: {
          list: 'GET /api/v1/parts',
          search: 'POST /api/v1/parts/search',
          get: 'GET /api/v1/parts/:id',
          create: 'POST /api/v1/parts',
          update: 'PATCH /api/v1/parts/:id',
          delete: 'DELETE /api/v1/parts/:id',
        },
        users: {
          list: 'GET /api/v1/users',
          get: 'GET /api/v1/users/:id',
          create: 'POST /api/v1/users',
          update: 'PATCH /api/v1/users/:id',
          delete: 'DELETE /api/v1/users/:id',
        },
        organizations: {
          list: 'GET /api/v1/organizations',
          get: 'GET /api/v1/organizations/:id',
          create: 'POST /api/v1/organizations',
          update: 'PATCH /api/v1/organizations/:id',
          delete: 'DELETE /api/v1/organizations/:id',
        },
      },
    },
  };
  res.json(response);
});

// 404 handler for API routes
app.use('/api/*', (req: Request, res: Response) => {
  const errorResponse: ErrorResponse = {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `API endpoint ${req.method} ${req.originalUrl} not found`,
    },
  };
  res.status(404).json(errorResponse);
});

// Global error handler
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Global error handler:', error);

  // Don't leak error details in production
  const isDevelopment = config.nodeEnv === 'development';
  
  const errorResponse: ErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isDevelopment ? error.message : 'An unexpected error occurred',
      ...(isDevelopment && { stack: error.stack }),
    },
  };
  
  res.status(500).json(errorResponse);
});

// Database connection test middleware
app.use(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isHealthy = await checkDatabaseHealth();
    if (!isHealthy) {
      throw new Error('Database connection failed');
    }
    next();
  } catch (error) {
    console.error('Database health check failed:', error);
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database service is temporarily unavailable',
      },
    });
  }
});

export async function startServer(): Promise<void> {
  try {
    // Connect to database
    await connectToDatabase();
    
    // Start server
    const server = app.listen(config.server.port, config.server.host, () => {
      console.log(`
🚀 2026 Parts Business Finder API Server
📍 Environment: ${config.nodeEnv}
🌐 Host: ${config.server.host}
🔌 Port: ${config.server.port}
📖 Docs: http://${config.server.host}:${config.server.port}/api/docs
🔍 Health: http://${config.server.host}:${config.server.port}/health
      `);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down gracefully');
      server.close(() => {
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down gracefully');
      server.close(() => {
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

export default app;