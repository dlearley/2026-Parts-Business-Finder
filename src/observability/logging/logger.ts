import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import config from '@/config';

export interface LogContext {
  requestId?: string;
  userId?: string;
  organizationId?: string;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  latency?: number;
  error?: any;
  [key: string]: any;
}

export interface StructuredLog {
  timestamp: string;
  level: 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
  service: string;
  message: string;
  context: LogContext;
  error?: {
    name: string;
    message: string;
    stack: string;
    code?: string;
  };
}

class Logger {
  private winston: winston.Logger;
  private serviceName: string;

  constructor() {
    this.serviceName = config.JAEGER_SERVICE_NAME;
    this.winston = this.createWinstonLogger();
  }

  private createWinstonLogger(): winston.Logger {
    const transports: winston.transport[] = [];

    // Console transport with JSON format
    if (config.NODE_ENV !== 'production') {
      transports.push(
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.json(),
            winston.format.colorize({ all: true })
          ),
        })
      );
    }

    // File transport with daily rotation
    const fileRotateTransport = new DailyRotateFile({
      filename: `${config.LOG_DIR}/application-%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '100m',
      maxFiles: `${config.LOG_RETENTION_DAYS}d`,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
    });

    transports.push(fileRotateTransport);

    // Error file transport
    const errorTransport = new DailyRotateFile({
      filename: `${config.LOG_DIR}/error-%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '100m',
      maxFiles: `${config.LOG_RETENTION_DAYS}d`,
      level: 'error',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
    });

    transports.push(errorTransport);

    return winston.createLogger({
      level: config.LOG_LEVEL,
      transports,
      exitOnError: false,
      defaultMeta: {
        service: this.serviceName,
      },
    });
  }

  private shouldSample(level: string): boolean {
    if (level === 'ERROR' || level === 'FATAL' || level === 'WARN') {
      return true; // Always log errors and warnings
    }

    if (level === 'INFO') {
      // Sample some info logs based on sample rate
      return Math.random() < config.LOG_SAMPLE_RATE;
    }

    if (level === 'DEBUG' || level === 'TRACE') {
      return config.NODE_ENV !== 'production';
    }

    return false;
  }

  private formatLog(level: string, message: string, context: LogContext = {}): StructuredLog {
    const log: StructuredLog = {
      timestamp: new Date().toISOString(),
      level: level as StructuredLog['level'],
      service: this.serviceName,
      message,
      context,
    };

    if (context.error) {
      log.error = {
        name: context.error.name,
        message: context.error.message,
        stack: context.error.stack,
        code: context.error.code,
      };
    }

    return log;
  }

  private log(level: string, message: string, context: LogContext = {}): void {
    if (!this.shouldSample(level)) {
      return;
    }

    const formattedLog = this.formatLog(level, message, context);
    this.winston.log(level, message, { ...context, service: this.serviceName });
  }

  trace(message: string, context: LogContext = {}): void {
    this.log('TRACE', message, context);
  }

  debug(message: string, context: LogContext = {}): void {
    this.log('DEBUG', message, context);
  }

  info(message: string, context: LogContext = {}): void {
    this.log('INFO', message, context);
  }

  warn(message: string, context: LogContext = {}): void {
    this.log('WARN', message, context);
  }

  error(message: string, context: LogContext = {}): void {
    this.log('ERROR', message, context);
  }

  fatal(message: string, context: LogContext = {}): void {
    this.log('FATAL', message, context);
  }

  // Request logging middleware
  requestMiddleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      const requestId = req.headers['x-request-id'] as string || uuidv4();
      const startTime = Date.now();

      // Add request ID to response headers
      res.setHeader('X-Request-ID', requestId);

      // Add request ID to request object for use in handlers
      (req as any).requestId = requestId;

      // Log request start
      this.info('Request started', {
        requestId,
        method: req.method,
        path: req.path,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        query: req.query,
      });

      // Override res.end to log response
      const originalEnd = res.end;
      res.end = (chunk?: any, encoding?: any) => {
        const duration = Date.now() - startTime;
        const statusCode = res.statusCode;

        // Determine log level based on status code
        let level = 'INFO';
        if (statusCode >= 500) {
          level = 'ERROR';
        } else if (statusCode >= 400) {
          level = 'WARN';
        }

        this.log(level, 'Request completed', {
          requestId,
          method: req.method,
          path: req.path,
          statusCode,
          latency: duration,
          userAgent: req.get('User-Agent'),
          ip: req.ip,
          contentLength: res.get('content-length'),
        });

        // Call original end method
        originalEnd.call(res, chunk, encoding);
      };

      next();
    };
  }

  // Performance logging for slow operations
  performance(operation: string, duration: number, context: LogContext = {}): void {
    const slowThreshold = 1000; // 1 second
    const verySlowThreshold = 5000; // 5 seconds

    let level = 'INFO';
    if (duration > verySlowThreshold) {
      level = 'FATAL';
    } else if (duration > slowThreshold) {
      level = 'WARN';
    }

    this.log(level, `Performance: ${operation}`, {
      ...context,
      latency: duration,
      operation,
    });
  }

  // Security event logging
  security(event: string, context: LogContext = {}): void {
    this.warn(`Security Event: ${event}`, {
      ...context,
      security: true,
      event,
    });
  }

  // Business event logging
  business(event: string, context: LogContext = {}): void {
    this.info(`Business Event: ${event}`, {
      ...context,
      business: true,
      event,
    });
  }

  // Audit event logging
  audit(event: string, context: LogContext = {}): void {
    this.info(`Audit Event: ${event}`, {
      ...context,
      audit: true,
      event,
    });
  }
}

// Create singleton instance
export const logger = new Logger();

// Export middleware
export const requestLogger = logger.requestMiddleware();