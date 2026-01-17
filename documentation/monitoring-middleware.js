/**
 * Express Middleware for Comprehensive Monitoring
 * Implements metrics collection, tracing, and cost tracking
 */

const promClient = require('prom-client');
const { trace, SpanStatusCode } = require('@opentelemetry/api');
const winston = require('winston');

// Prometheus metrics
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ timeout: 10000 });

// Custom metrics for business logic
const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code', 'service']
});

const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code', 'service'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
});

const businessTransactionsTotal = new promClient.Counter({
  name: 'business_transactions_total',
  help: 'Total number of business transactions',
  labelNames: ['transaction_type', 'status', 'service']
});

const queueDepth = new promClient.Gauge({
  name: 'queue_depth',
  help: 'Current queue depth',
  labelNames: ['queue_name', 'service']
});

const databaseConnectionPool = new promClient.Gauge({
  name: 'database_connections_active',
  help: 'Active database connections',
  labelNames: ['database', 'pool_name', 'service']
});

const costPerRequest = new promClient.Histogram({
  name: 'cost_per_request_dollars',
  help: 'Estimated cost per request in dollars',
  labelNames: ['service', 'operation_type'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1.0]
});

// Logger configuration
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { 
    service: process.env.SERVICE_NAME || 'unknown-service',
    version: process.env.SERVICE_VERSION || '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  },
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

// Tracer setup
const tracer = trace.getTracer('application-service', '1.0.0');

class MonitoringMiddleware {
  
  /**
   * Express middleware for comprehensive request monitoring
   */
  static requestMonitoring() {
    return (req, res, next) => {
      const startTime = Date.now();
      const requestId = req.headers['x-request-id'] || generateRequestId();
      
      // Add request ID to request object
      req.requestId = requestId;
      
      // Start distributed tracing span
      const span = tracer.startSpan(`${req.method} ${req.path}`, {
        attributes: {
          'http.method': req.method,
          'http.route': req.route?.path || req.path,
          'http.url': req.url,
          'http.user_agent': req.headers['user-agent'],
          'http.request_id': requestId,
          'service.name': process.env.SERVICE_NAME || 'unknown-service',
          'service.version': process.env.SERVICE_VERSION || '1.0.0'
        }
      });
      
      // Add request ID to response headers
      res.setHeader('X-Request-ID', requestId);
      
      // Log incoming request
      logger.info('Incoming request', {
        requestId,
        method: req.method,
        url: req.url,
        userAgent: req.headers['user-agent'],
        ip: req.ip
      });
      
      // Override res.end to capture response metrics
      const originalEnd = res.end;
      res.end = function(...args) {
        const duration = (Date.now() - startTime) / 1000;
        const route = req.route?.path || req.path;
        const statusCode = res.statusCode;
        
        // Record Prometheus metrics
        httpRequestsTotal.inc({
          method: req.method,
          route: route,
          status_code: statusCode.toString(),
          service: process.env.SERVICE_NAME || 'unknown-service'
        });
        
        httpRequestDuration.observe({
          method: req.method,
          route: route,
          status_code: statusCode.toString(),
          service: process.env.SERVICE_NAME || 'unknown-service'
        }, duration);
        
        // Record cost estimation
        const estimatedCost = this.calculateRequestCost(duration, req.path);
        costPerRequest.observe({
          service: process.env.SERVICE_NAME || 'unknown-service',
          operation_type: this.getOperationType(req.path)
        }, estimatedCost);
        
        // End tracing span
        span.setAttributes({
          'http.status_code': statusCode,
          'http.response_time': duration,
          'error': statusCode >= 400
        });
        
        if (statusCode >= 400) {
          span.setStatus({ code: SpanStatusCode.ERROR });
        } else {
          span.setStatus({ code: SpanStatusCode.OK });
        }
        span.end();
        
        // Log response
        logger.info('Request completed', {
          requestId,
          method: req.method,
          url: req.url,
          statusCode,
          duration: `${duration}s`,
          cost: `$${estimatedCost.toFixed(6)}`
        });
        
        // Call original end method
        originalEnd.apply(res, args);
      }.bind(this);
      
      next();
    };
  }
  
  /**
   * Middleware for business transaction monitoring
   */
  static transactionMonitoring() {
    return (req, res, next) => {
      req.recordTransaction = (transactionType, status = 'success') => {
        businessTransactionsTotal.inc({
          transaction_type: transactionType,
          status: status,
          service: process.env.SERVICE_NAME || 'unknown-service'
        });
        
        logger.info('Business transaction', {
          requestId: req.requestId,
          transactionType,
          status
        });
      };
      
      next();
    };
  }
  
  /**
   * Middleware for database connection monitoring
   */
  static databaseMonitoring(dbPool) {
    return (req, res, next) => {
      // Monitor connection pool
      if (dbPool) {
        databaseConnectionPool.set({
          database: 'postgresql',
          pool_name: 'default',
          service: process.env.SERVICE_NAME || 'unknown-service'
        }, dbPool.totalCount || 0);
      }
      
      next();
    };
  }
  
  /**
   * Middleware for queue monitoring
   */
  static queueMonitoring() {
    return (req, res, next) => {
      req.updateQueueDepth = (queueName, depth) => {
        queueDepth.set({
          queue_name: queueName,
          service: process.env.SERVICE_NAME || 'unknown-service'
        }, depth);
      };
      
      next();
    };
  }
  
  /**
   * Health check endpoint
   */
  static healthCheck() {
    return (req, res) => {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.env.SERVICE_VERSION || '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        service: process.env.SERVICE_NAME || 'unknown-service'
      };
      
      res.json(health);
    };
  }
  
  /**
   * Metrics endpoint for Prometheus scraping
   */
  static metrics() {
    return (req, res) => {
      res.set('Content-Type', promClient.register.contentType);
      res.end(promClient.register.metrics());
    };
  }
  
  /**
   * Error handling middleware with monitoring
   */
  static errorHandler() {
    return (err, req, res, next) => {
      const requestId = req.requestId || 'unknown';
      
      // Record error metrics
      httpRequestsTotal.inc({
        method: req.method,
        route: req.route?.path || req.path,
        status_code: '500',
        service: process.env.SERVICE_NAME || 'unknown-service'
      });
      
      businessTransactionsTotal.inc({
        transaction_type: 'error',
        status: 'failure',
        service: process.env.SERVICE_NAME || 'unknown-service'
      });
      
      // Log error
      logger.error('Request error', {
        requestId,
        error: err.message,
        stack: err.stack,
        method: req.method,
        url: req.url
      });
      
      // Set error span
      const currentSpan = trace.getCurrentSpan();
      if (currentSpan) {
        currentSpan.setStatus({
          code: SpanStatusCode.ERROR,
          message: err.message
        });
      }
      
      res.status(500).json({
        error: 'Internal Server Error',
        requestId: requestId,
        timestamp: new Date().toISOString()
      });
    };
  }
  
  /**
   * Calculate estimated cost for a request
   */
  calculateRequestCost(duration, path) {
    // Base cost calculation (simplified model)
    const baseCost = 0.00001; // $0.00001 per request
    const cpuCost = duration * 0.000001; // CPU cost based on duration
    const memoryCost = 0.000001; // Memory cost per request
    const storageCost = 0.0000001; // Storage I/O cost
    
    // Add operation-specific costs
    let operationMultiplier = 1.0;
    if (path.includes('/api/database')) {
      operationMultiplier = 5.0; // Database operations are more expensive
    } else if (path.includes('/api/external')) {
      operationMultiplier = 3.0; // External API calls
    } else if (path.includes('/api/cache')) {
      operationMultiplier = 0.1; // Cache operations are cheaper
    }
    
    return (baseCost + cpuCost + memoryCost + storageCost) * operationMultiplier;
  }
  
  /**
   * Get operation type from request path
   */
  getOperationType(path) {
    if (path.includes('/api/database')) return 'database';
    if (path.includes('/api/external')) return 'external_api';
    if (path.includes('/api/cache')) return 'cache';
    if (path.includes('/api/auth')) return 'authentication';
    if (path.includes('/api/files')) return 'file_operation';
    return 'general';
  }
  
  /**
   * Structured logging utility
   */
  static logger() {
    return logger;
  }
}

/**
 * Generate unique request ID
 */
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = MonitoringMiddleware;