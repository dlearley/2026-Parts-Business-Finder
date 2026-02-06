import { logger } from './logger.service';

export class ErrorTracker {
  static trackError(error: Error, context: any = {}) {
    const errorDetails = {
      message: error.message,
      stack: error.stack,
      name: error.name,
      ...context,
    };

    logger.error('Tracked error:', errorDetails);

    // In a real application, you might send this to Sentry or another service
  }
}
