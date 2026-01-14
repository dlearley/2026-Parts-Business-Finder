import { logger } from '@/lib/logger/logger.service';
import { errorTracker } from '@/lib/monitoring/sentry';

export type ErrorEvent = {
  name: string;
  message: string;
  level?: 'info' | 'warning' | 'error' | 'fatal';
  tags?: Record<string, string>;
  context?: Record<string, unknown>;
};

export function captureErrorEvent(event: ErrorEvent): void {
  logger.info(event.message, {
    event: {
      name: event.name,
      level: event.level,
      tags: event.tags,
      ...event.context
    }
  });

  errorTracker.captureMessage(event.message, {
    level: event.level,
    tags: event.tags,
    extra: event.context
  });
}
