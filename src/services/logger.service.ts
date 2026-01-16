import winston from 'winston';

const { combine, timestamp, json, colorize, printf, errors } = winston.format;

/**
 * Custom format for console output in development
 */
const consoleFormat = printf(({ level, message, timestamp, requestId, ...meta }) => {
  const reqInfo = requestId ? `[${requestId}]` : '';
  const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} ${reqInfo} ${level}: ${message}${metaStr}`;
});

/**
 * Create logger instance
 */
export const loggerService = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    errors({ stack: true }),
    timestamp(),
    json()
  ),
  defaultMeta: {
    service: 'pbf-api',
    version: '0.1.0'
  },
  transports: [
    // Console transport
    new winston.transports.Console({
      format: process.env.NODE_ENV === 'production' 
        ? combine(colorize({ all: false }), json())
        : combine(colorize(), consoleFormat)
    })
  ],
  // Handle uncaught exceptions and rejections
  exceptionHandlers: [
    new winston.transports.Console()
  ],
  rejectionHandlers: [
    new winston.transports.Console()
  ]
});

/**
 * Logger middleware for Express requests
 */
export const loggerMiddleware = (
  req: any,
  res: any,
  next: any
): void => {
  const startTime = Date.now();
  
  // Ensure request has an ID
  if (!req.id) {
    req.id = uuidv4();
  }

  // Log request start
  loggerService.info('Request started', {
    requestId: req.id,
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    contentLength: req.get('Content-Length'),
    timestamp: new Date().toISOString()
  });

  // Override res.json to log response
  const originalJson = res.json;
  res.json = function(data: any) {
    const duration = Date.now() - startTime;
    
    loggerService.info('Request completed', {
      requestId: req.id,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration,
      contentLength: JSON.stringify(data).length,
      timestamp: new Date().toISOString()
    });

    return originalJson.call(this, data);
  };

  // Override res.end to log response for non-JSON responses
  const originalEnd = res.end;
  res.end = function(chunk?: any) {
    const duration = Date.now() - startTime;
    
    loggerService.info('Request completed', {
      requestId: req.id,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration,
      contentLength: chunk ? Buffer.byteLength(chunk) : 0,
      timestamp: new Date().toISOString()
    });

    return originalEnd.call(this, chunk);
  };

  next();
};

/**
 * Log error with request context
 */
export const logError = (
  error: Error,
  req?: any,
  additionalContext?: Record<string, any>
): void => {
  const context = {
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack
    },
    requestId: req?.id,
    method: req?.method,
    url: req?.url,
    ip: req?.ip,
    userAgent: req?.get('User-Agent'),
    timestamp: new Date().toISOString(),
    ...additionalContext
  };

  loggerService.error('Request error', context);
};

/**
 * Log database operation
 */
export const logDatabaseOperation = (
  operation: string,
  duration: number,
  success: boolean,
  additionalContext?: Record<string, any>
): void => {
  const logData = {
    operation,
    duration,
    success,
    timestamp: new Date().toISOString(),
    ...additionalContext
  };

  if (success) {
    loggerService.debug('Database operation completed', logData);
  } else {
    loggerService.error('Database operation failed', logData);
  }
};

/**
 * Log security events
 */
export const logSecurityEvent = (
  event: string,
  req: any,
  additionalContext?: Record<string, any>
): void => {
  loggerService.warn('Security event', {
    event,
    requestId: req.id,
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString(),
    ...additionalContext
  });
};

/**
 * Log performance metrics
 */
export const logPerformanceMetric = (
  metric: string,
  value: number,
  unit: string,
  context?: Record<string, any>
): void => {
  loggerService.info('Performance metric', {
    metric,
    value,
    unit,
    timestamp: new Date().toISOString(),
    ...context
  });
};

// Export logger service for use in other modules
export default loggerService;