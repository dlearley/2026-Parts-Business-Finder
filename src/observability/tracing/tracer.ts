import { initTracer } from 'jaeger-client';
import { FORMAT_HTTP_HEADERS, Tags, Span, SpanContext } from 'opentracing';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../logging/logger';
import config from '@/config';

// Jaeger tracer configuration
const tracer = initTracer(
  {
    serviceName: config.JAEGER_SERVICE_NAME,
    reporter: {
      logSpans: true,
      agentHost: 'localhost',
      agentPort: 6832,
    },
    sampler: {
      type: 'const',
      param: config.TRACE_SAMPLING_RATE,
    },
  },
  {
    logger: {
      info: (message: string) => logger.info(message),
      error: (message: string) => logger.error(message),
    },
  }
);

export interface TraceContext {
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  baggage?: Record<string, any>;
}

export interface TraceOptions {
  operationName: string;
  tags?: Record<string, any>;
  startTime?: number;
  childOf?: Span | SpanContext;
}

// Middleware to extract trace context from headers
export function tracingMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const spanContext = tracer.extract(FORMAT_HTTP_HEADERS, req.headers as any);
    
    const span = tracer.startSpan(`${req.method} ${req.path}`, {
      childOf: spanContext,
    });

    // Add standard HTTP tags
    span.setTag(Tags.HTTP_METHOD, req.method);
    span.setTag(Tags.HTTP_URL, req.url);
    span.setTag(Tags.SPAN_KIND, Tags.SPAN_KIND_RPC_SERVER);

    // Add custom tags
    span.setTag('request.id', req.headers['x-request-id'] || 'unknown');
    span.setTag('user.id', req.headers['x-user-id'] || 'anonymous');
    span.setTag('organization.id', req.headers['x-organization-id'] || 'unknown');

    // Add span to request for use in handlers
    (req as any).span = span;

    // Override res.end to finish span
    const originalEnd = res.end;
    res.end = (chunk?: any, encoding?: any) => {
      span.setTag(Tags.HTTP_STATUS_CODE, res.statusCode);
      
      if (res.statusCode >= 400) {
        span.setTag(Tags.ERROR, true);
      }

      span.finish();
      originalEnd.call(res, chunk, encoding);
    };

    next();
  };
}

// Start a new span
export function startSpan(options: TraceOptions): Span {
  const span = tracer.startSpan(options.operationName, {
    childOf: options.childOf,
    startTime: options.startTime,
  });

  if (options.tags) {
    Object.entries(options.tags).forEach(([key, value]) => {
      span.setTag(key, value);
    });
  }

  return span;
}

// Start a span from request
export function startSpanFromRequest(req: Request, operationName: string, tags?: Record<string, any>): Span {
  const parentSpan = (req as any).span;
  const span = tracer.startSpan(operationName, { childOf: parentSpan });

  if (tags) {
    Object.entries(tags).forEach(([key, value]) => {
      span.setTag(key, value);
    });
  }

  return span;
}

// Start a span from existing span
export function startSpanFromSpan(parentSpan: Span, operationName: string, tags?: Record<string, any>): Span {
  const span = tracer.startSpan(operationName, { childOf: parentSpan });

  if (tags) {
    Object.entries(tags).forEach(([key, value]) => {
      span.setTag(key, value);
    });
  }

  return span;
}

// Inject trace context into headers
export function injectTraceContext(headers: Record<string, string>, span: Span): void {
  tracer.inject(span, FORMAT_HTTP_HEADERS, headers);
}

// Get trace context for logging
export function getTraceContext(span: Span): TraceContext {
  const context = span.context();
  return {
    traceId: context.traceId,
    spanId: context.spanId,
    parentSpanId: (context as any).parentId,
  };
}

// Utility functions for common tracing patterns

// Database operation tracing
export function traceDatabaseOperation(
  span: Span,
  operation: string,
  table: string,
  query: string,
  duration: number,
  error?: Error
): void {
  const dbSpan = startSpanFromSpan(span, `database.${operation}`, {
    'db.type': 'postgresql',
    'db.table': table,
    'db.statement': query.substring(0, 100), // Limit statement length
    'db.duration_ms': duration,
  });

  if (error) {
    dbSpan.setTag(Tags.ERROR, true);
    dbSpan.log({
      'error.object': error,
      'error.kind': error.name,
      'message': error.message,
    });
  }

  dbSpan.finish();
}

// External API tracing
export function traceExternalApi(
  span: Span,
  service: string,
  endpoint: string,
  method: string,
  url: string,
  duration: number,
  statusCode: number,
  error?: Error
): void {
  const apiSpan = startSpanFromSpan(span, `external_api.${service}`, {
    'http.method': method,
    'http.url': url,
    'http.status_code': statusCode,
    'external.service': service,
    'external.endpoint': endpoint,
    'external.duration_ms': duration,
  });

  if (error) {
    apiSpan.setTag(Tags.ERROR, true);
    apiSpan.log({
      'error.object': error,
      'error.kind': error.name,
      'message': error.message,
    });
  }

  apiSpan.finish();
}

// Cache operation tracing
export function traceCacheOperation(
  span: Span,
  operation: string,
  key: string,
  hit: boolean,
  duration: number
): void {
  const cacheSpan = startSpanFromSpan(span, `cache.${operation}`, {
    'cache.operation': operation,
    'cache.key': key,
    'cache.hit': hit,
    'cache.duration_ms': duration,
  });

  cacheSpan.finish();
}

// Message queue tracing
export function traceMessageQueue(
  span: Span,
  operation: string,
  queueName: string,
  messageType: string,
  duration: number,
  error?: Error
): void {
  const queueSpan = startSpanFromSpan(span, `queue.${operation}`, {
    'message.queue': queueName,
    'message.type': messageType,
    'message.duration_ms': duration,
  });

  if (error) {
    queueSpan.setTag(Tags.ERROR, true);
    queueSpan.log({
      'error.object': error,
      'error.kind': error.name,
      'message': error.message,
    });
  }

  queueSpan.finish();
}

// Business logic tracing
export function traceBusinessOperation(
  span: Span,
  operation: string,
  resourceType: string,
  resourceId: string,
  metadata?: Record<string, any>
): void {
  const businessSpan = startSpanFromSpan(span, `business.${operation}`, {
    'business.operation': operation,
    'business.resource_type': resourceType,
    'business.resource_id': resourceId,
    ...metadata,
  });

  return businessSpan;
}

// Performance tracing for slow operations
export function traceSlowOperation(
  span: Span,
  operation: string,
  duration: number,
  threshold: number = 1000
): void {
  if (duration > threshold) {
    const perfSpan = startSpanFromSpan(span, `performance.slow_${operation}`, {
      'performance.operation': operation,
      'performance.duration_ms': duration,
      'performance.threshold_ms': threshold,
      'performance.flag': 'slow',
    });

    perfSpan.setTag(Tags.WARNING, true);
    perfSpan.finish();

    logger.warn(`Slow operation detected: ${operation}`, {
      duration,
      threshold,
      traceId: span.context().traceId,
    });
  }
}

// Error tracing
export function traceError(
  span: Span,
  error: Error,
  context?: Record<string, any>
): void {
  span.setTag(Tags.ERROR, true);
  span.log({
    'error.object': error,
    'error.kind': error.name,
    'message': error.message,
    stack: error.stack,
    ...context,
  });

  logger.error('Error traced', {
    error: error.message,
    traceId: span.context().traceId,
    ...context,
  });
}

// Child span context manager
export class SpanContextManager {
  private spans = new Map<string, Span>();

  setSpan(key: string, span: Span): void {
    this.spans.set(key, span);
  }

  getSpan(key: string): Span | undefined {
    return this.spans.get(key);
  }

  removeSpan(key: string): void {
    this.spans.delete(key);
  }

  clear(): void {
    this.spans.clear();
  }
}

// Create a context manager for the current request
export function createRequestContext(req: Request): SpanContextManager {
  return new SpanContextManager();
}

// Utility to get current trace context for logging
export function getCurrentTraceContext(req: Request): TraceContext {
  const span = (req as any).span;
  if (span) {
    return getTraceContext(span);
  }
  return {};
}

// Graceful shutdown
export function closeTracer(): Promise<void> {
  return new Promise((resolve) => {
    tracer.close(() => {
      logger.info('Jaeger tracer closed');
      resolve();
    });
  });
}