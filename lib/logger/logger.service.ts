import { getLogContext } from './contextual';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  error?: {
    message: string;
    stack?: string;
    code?: string;
    name?: string;
  };
  requestId: string;
  userId?: string;
  traceId?: string;
  spanId?: string;
  duration?: number;
}

export type ErrorTracker = {
  captureException: (error: unknown, context?: Record<string, unknown>) => void;
  captureMessage: (message: string, context?: Record<string, unknown>) => void;
};

export class Logger {
  private tracker?: ErrorTracker;

  setErrorTracker(tracker?: ErrorTracker) {
    this.tracker = tracker;
  }

  debug(message: string, context?: Record<string, unknown>) {
    this.log('debug', message, undefined, context);
  }

  info(message: string, context?: Record<string, unknown>) {
    this.log('info', message, undefined, context);
  }

  warn(message: string, context?: Record<string, unknown>) {
    this.log('warn', message, undefined, context);
  }

  error(message: string, error?: unknown, context?: Record<string, unknown>) {
    this.log('error', message, error, context);
  }

  fatal(message: string, error?: unknown, context?: Record<string, unknown>) {
    this.log('fatal', message, error, context);
  }

  captureException(error: unknown, context?: Record<string, unknown>) {
    const err = error instanceof Error ? error : undefined;
    this.log('error', err?.message ?? 'Exception', error, context);
    this.tracker?.captureException(error, context);
  }

  private log(level: LogLevel, message: string, error?: unknown, context?: Record<string, unknown>) {
    const ctx = getLogContext();
    const requestId =
      (context?.requestId as string | undefined) ??
      ctx.requestId ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'unknown');

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: context ? this.sanitizeContext(context) : undefined,
      error: error ? this.serializeError(error) : undefined,
      requestId,
      userId: (context?.userId as string | undefined) ?? ctx.userId,
      traceId: (context?.traceId as string | undefined) ?? ctx.traceId,
      spanId: (context?.spanId as string | undefined) ?? ctx.spanId,
      duration: typeof context?.duration === 'number' ? (context.duration as number) : undefined
    };

    const serialized = JSON.stringify(entry);

    switch (level) {
      case 'debug':
        console.debug(serialized);
        break;
      case 'info':
        console.info(serialized);
        break;
      case 'warn':
        console.warn(serialized);
        break;
      case 'error':
      case 'fatal':
        console.error(serialized);
        break;
      default:
        console.log(serialized);
    }

    if (level === 'fatal') {
      void this.triggerCriticalAlert(entry);
    }
  }

  private async triggerCriticalAlert(entry: LogEntry) {
    try {
      const { routeAlert } = await import('@/lib/monitoring/alert-router');

      routeAlert({
        ruleId: 'critical_error',
        severity: 'critical',
        title: entry.message,
        message: entry.error?.message ?? entry.message,
        context: {
          requestId: entry.requestId,
          traceId: entry.traceId,
          userId: entry.userId,
          error: entry.error,
          context: entry.context
        },
        timestamp: entry.timestamp
      });
    } catch {
      // ignore alerting failures
    }
  }

  private serializeError(error: unknown): LogEntry['error'] {
    if (error instanceof Error) {
      return {
        name: error.name,
        message: error.message,
        stack: error.stack,
        code: (error as any).code
      };
    }

    return {
      message: typeof error === 'string' ? error : 'Unknown error',
      stack: undefined
    };
  }

  private sanitizeContext(context: Record<string, unknown>) {
    const { authorization, cookie, ...rest } = context as any;
    // avoid leaking sensitive headers in logs
    return rest as Record<string, unknown>;
  }
}

export const logger = new Logger();
