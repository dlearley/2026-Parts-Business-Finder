import express from 'express';
import { createServer } from 'http';
import { corsMiddleware } from './middleware/cors.js';
import { helmetMiddleware } from './middleware/helmet.js';
import { compressionMiddleware } from './middleware/compression.js';
import { rateLimitMiddleware } from './middleware/rate-limit.js';
import { loggerMiddleware } from './middleware/logger.js';
import { validationMiddleware } from './middleware/validation.js';
import { sanitizerMiddleware } from './middleware/sanitizer.js';
import { errorHandlerMiddleware } from './middleware/error-handler.js';
import { notFoundMiddleware } from './middleware/not-found.js';
import { registerRoutes } from './routes/index.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Create and configure Express application
 */
export function createApp(): express.Application {
  const app = express();

  // Request ID middleware (must be first)
  app.use((req, res, next) => {
    req.id = req.headers['x-request-id'] as string || uuidv4();
    res.setHeader('X-Request-ID', req.id);
    next();
  });

  // Request logging middleware
  app.use(loggerMiddleware);

  // Security headers
  app.use(helmetMiddleware);

  // CORS configuration
  app.use(corsMiddleware);

  // Response compression
  app.use(compressionMiddleware);

  // Parse request bodies
  app.use(express.json({ 
    limit: '10mb',
    strict: true,
    type: 'application/json'
  }));
  
  app.use(express.urlencoded({ 
    extended: true, 
    limit: '10mb' 
  }));

  // Input sanitization
  app.use(sanitizerMiddleware);

  // Rate limiting
  app.use(rateLimitMiddleware);

  // Request validation
  app.use(validationMiddleware);

  // Register API routes
  registerRoutes(app);

  // 404 handler
  app.use(notFoundMiddleware);

  // Global error handler (must be last)
  app.use(errorHandlerMiddleware);

  return app;
}

// Create the app instance
const app = createApp();

// Export the configured app
export default app;

// Type augmentation for request ID
declare global {
  namespace Express {
    interface Request {
      id: string;
    }
  }
}