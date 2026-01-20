import { Request, Response, NextFunction } from 'express';
import { requestLogger, logger } from '../observability/logging/logger';
import { metricsMiddleware } from '../observability/metrics/collector';
import { tracingMiddleware } from '../observability/tracing/tracer';
import { alertingMiddleware } from '../observability/alerting/manager';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import config from '@/config';

export interface RequestContext {
  requestId: string;
  userId?: string;
  organizationId?: string;
  startTime: number;
  traceId?: string;
  spanId?: string;
}

// Extend Express Request type to include our context
declare global {
  namespace Express {
    interface Request {
      context: RequestContext;
      span?: any;
    }
  }
}

// Request context middleware
export function requestContextMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestId = req.headers['x-request-id'] as string || generateRequestId();
    const userId = req.headers['x-user-id'] as string;
    const organizationId = req.headers['x-organization-id'] as string;

    req.context = {
      requestId,
      userId,
      organizationId,
      startTime: Date.now(),
    };

    // Add request ID to response headers
    res.setHeader('X-Request-ID', requestId);

    next();
  };
}

// Generate unique request ID
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Security middleware
export function securityMiddleware() {
  return [
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
    cors({
      origin: (origin, callback) => {
        // In production, you would check against a whitelist
        callback(null, true);
      },
      credentials: true,
    }),
    compression(),
    rateLimit({
      windowMs: config.RATE_LIMIT_WINDOW_MS,
      max: config.RATE_LIMIT_MAX,
      message: {
        error: 'Rate limit exceeded',
        message: 'Too many requests from this IP, please try again later.',
      },
      standardHeaders: true,
      legacyHeaders: false,
    }),
  ];
}

// Observability middleware
export function observabilityMiddleware() {
  return [
    requestLogger,
    requestContextMiddleware(),
    tracingMiddleware(),
    metricsMiddleware(),
    alertingMiddleware(),
  ];
}

// Error handling middleware
export function errorHandlingMiddleware() {
  return (error: Error, req: Request, res: Response, next: NextFunction) => {
    const startTime = req.context?.startTime || Date.now();
    const duration = Date.now() - startTime;

    // Log error with context
    logger.error('Request error occurred', {
      requestId: req.context?.requestId,
      method: req.method,
      path: req.path,
      error: error.message,
      stack: error.stack,
      duration,
      userId: req.context?.userId,
      organizationId: req.context?.organizationId,
    });

    // Determine error type and status code
    let statusCode = 500;
    let errorCode = 'INTERNAL_ERROR';

    if (error.name === 'ValidationError') {
      statusCode = 400;
      errorCode = 'VALIDATION_ERROR';
    } else if (error.name === 'UnauthorizedError') {
      statusCode = 401;
      errorCode = 'UNAUTHORIZED';
    } else if (error.name === 'ForbiddenError') {
      statusCode = 403;
      errorCode = 'FORBIDDEN';
    } else if (error.name === 'NotFoundError') {
      statusCode = 404;
      errorCode = 'NOT_FOUND';
    } else if (error.name === 'ConflictError') {
      statusCode = 409;
      errorCode = 'CONFLICT';
    } else if ((error as any).circuitBreakerOpen) {
      statusCode = 503;
      errorCode = 'SERVICE_UNAVAILABLE';
    }

    // Send error response
    res.status(statusCode).json({
      error: {
        code: errorCode,
        message: error.message || 'An unexpected error occurred',
        status: statusCode,
        requestId: req.context?.requestId,
        timestamp: new Date().toISOString(),
        ...(config.NODE_ENV === 'development' && {
          stack: error.stack,
        }),
      },
    });
  };
}

// Custom error classes
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends Error {
  constructor(message: string = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error {
  constructor(message: string = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string = 'Resource not found') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  constructor(message: string = 'Resource conflict') {
    super(message);
    this.name = 'ConflictError';
  }
}

// Async error wrapper
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Validation middleware
export function validateRequest(validationSchema: any) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error } = validationSchema.validate(req.body);
    
    if (error) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: error.details.map((detail: any) => ({
            field: detail.path.join('.'),
            message: detail.message,
          })),
          requestId: req.context?.requestId,
          timestamp: new Date().toISOString(),
        },
      });
    }

    next();
  };
}

// Authentication middleware
export function authenticate() {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      throw new UnauthorizedError('Authorization token required');
    }

    // In a real implementation, you would verify the JWT token
    // For now, we'll just extract user info from headers
    const userId = req.headers['x-user-id'] as string;
    if (!userId) {
      throw new UnauthorizedError('User ID required');
    }

    req.context.userId = userId;
    next();
  };
}

// Organization context middleware
export function requireOrganization() {
  return (req: Request, res: Response, next: NextFunction) => {
    const organizationId = req.headers['x-organization-id'] as string;
    
    if (!organizationId) {
      throw new ForbiddenError('Organization ID required');
    }

    req.context.organizationId = organizationId;
    next();
  };
}

// Request logging helper
export function logRequest(req: Request, message: string, context: any = {}) {
  logger.info(message, {
    requestId: req.context?.requestId,
    method: req.method,
    path: req.path,
    userId: req.context?.userId,
    organizationId: req.context?.organizationId,
    ...context,
  });
}

// Performance monitoring middleware
export function performanceMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();

    // Override res.end to measure performance
    const originalEnd = res.end;
    res.end = (chunk?: any, encoding?: any) => {
      const duration = Date.now() - startTime;
      
      // Log slow requests
      if (duration > 1000) {
        logger.warn('Slow request detected', {
          requestId: req.context?.requestId,
          method: req.method,
          path: req.path,
          duration,
          userId: req.context?.userId,
          organizationId: req.context?.organizationId,
        });
      }

      // Call original end method
      originalEnd.call(res, chunk, encoding);
    };

    next();
  };
}

// Health check middleware for external dependencies
export function dependencyHealthCheck() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // This would check critical dependencies before allowing request
    // For now, we'll just pass through
    next();
  };
}