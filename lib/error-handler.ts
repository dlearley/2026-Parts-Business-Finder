import { logger } from '@/lib/logger/logger.service';

export function initGlobalErrorHandler(options?: { notifyUser?: (message: string) => void }) {
  if (typeof window === 'undefined') return;

  const notify = options?.notifyUser;

  window.addEventListener('error', (event) => {
    logger.captureException(event.error ?? new Error(event.message), {
      context: 'window.onerror',
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno
    });

    notify?.('An unexpected error occurred.');
  });

  window.addEventListener('unhandledrejection', (event) => {
    logger.captureException(event.reason, {
      context: 'unhandledrejection'
    });

    notify?.('A request failed unexpectedly.');
  });
}
