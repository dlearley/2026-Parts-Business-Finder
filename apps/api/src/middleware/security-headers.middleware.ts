import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import { config } from '../config/app.config';
import { logger } from '../utils/logger';

export class SecurityHeadersMiddleware {
  private static instance: SecurityHeadersMiddleware;

  private constructor() {}

  public static getInstance(): SecurityHeadersMiddleware {
    if (!SecurityHeadersMiddleware.instance) {
      SecurityHeadersMiddleware.instance = new SecurityHeadersMiddleware();
    }
    return SecurityHeadersMiddleware.instance;
  }

  /**
   * Security headers using helmet
   */
  applySecurityHeaders() {
    return helmet({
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
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true,
      },
      ieNoOpen: true,
      noSniff: true,
      originAgentCluster: true,
      permittedCrossDomainPolicies: false,
      referrerPolicy: { policy: "no-referrer" },
      xssFilter: true,
    });
  }

  /**
   * Cors configuration
   */
  applyCors() {
    const cors = require('cors');
    
    return cors({
      origin: (origin: string | undefined, callback: Function) => {
        // Allow requests with no origin (mobile apps, curl, etc)
        if (!origin) {
          return callback(null, true);
        }

        // Check if origin is in the allowed list
        const allowedOrigins = config.cors.corsOrigin.split(',');
        const isAllowed = allowedOrigins.some(allowed => {
          if (allowed.includes('*')) {
            // Handle wildcard patterns
            const pattern = new RegExp(allowed.replace(/\*/g, '.*'));
            return pattern.test(origin);
          }
          return allowed === origin;
        });

        if (isAllowed) {
          callback(null, true);
        } else {
          logger.warn('CORS blocked request from origin', { origin });
          callback(new Error('Not allowed by CORS'));
        }
      },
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
      maxAge: 86400, // 24 hours
    });
  }

  /**
   * Remove sensitive headers
   */
  removeSensitiveHeaders() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Remove headers that reveal stack or technology details
      res.removeHeader('X-Powered-By');
      res.removeHeader('Server');
      
      next();
    };
  }

  /**
   * Add security-related headers for auth endpoints
   */
  addAuthSecurityHeaders() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Set cache control for auth endpoints
      if (req.path.includes('/auth/')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
      }

      // Set content type options
      res.setHeader('X-Content-Type-Options', 'nosniff');
      
      next();
    };
  }

  /**
   * Validate content type for API requests
   */
  validateContentType() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Skip for GET and OPTIONS requests
      if (req.method === 'GET' || req.method === 'OPTIONS' || req.method === 'HEAD') {
        return next();
      }

      // Skip for specific paths (like file uploads)
      const skipPaths = ['/upload', '/import', '/files'];
      if (skipPaths.some(path => req.path.includes(path))) {
        return next();
      }

      // Require Content-Type header for POST/PUT/PATCH
      const contentType = req.headers['content-type'];
      
      if (!contentType) {
        logger.warn('Missing Content-Type header', {
          path: req.path,
          method: req.method,
        });
        
        return res.status(400).json({
          error: 'Missing Content-Type',
          message: 'Content-Type header is required',
        });
      }

      // Validate JSON content type
      if (!contentType.includes('application/json')) {
        logger.warn('Invalid Content-Type', {
          path: req.path,
          method: req.method,
          contentType,
        });
        
        return res.status(400).json({
          error: 'Invalid Content-Type',
          message: 'Content-Type must be application/json',
        });
      }

      next();
    };
  }

  /**
   * Add request ID for tracing
   */
  addRequestId() {
    return (req: Request, res: Response, next: NextFunction) => {
      const requestId = require('crypto').randomUUID();
      req.headers['x-request-id'] = requestId;
      res.setHeader('X-Request-ID', requestId);
      next();
    };
  }

  /**
   * Combined security middleware stack
   */
  applyAllSecurityHeaders() {
    return [
      this.applySecurityHeaders(),
      this.applyCors(),
      this.removeSensitiveHeaders(),
      this.addAuthSecurityHeaders(),
      this.validateContentType(),
      this.addRequestId(),
    ];
  }

  /**
   * Log security policy violations (for CSP reporting)
   */
  setupCSPReporting() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/csp-report') {
        if (req.method === 'POST') {
          const cspReport = req.body;
          logger.warn('CSP Violation detected', {
            cspReport,
            userAgent: req.get('user-agent'),
          });
          res.status(204).send();
          return;
        }
      }
      next();
    };
  }
}

// Export singleton instance
export const securityHeadersMiddleware = SecurityHeadersMiddleware.getInstance();
