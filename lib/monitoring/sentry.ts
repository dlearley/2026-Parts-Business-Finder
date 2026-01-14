import * as Sentry from '@sentry/nextjs';

let isInitialized = false;

export function initSentry() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || isInitialized) return;

  const integrations: any[] = [];

  if (typeof window !== 'undefined' && (Sentry as any).Replay) {
    integrations.push(
      new (Sentry as any).Replay({
        maskAllText: true,
        blockAllMedia: true
      })
    );
  }

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
    release: process.env.APP_VERSION,
    integrations,
    replaysSessionSampleRate: Number(process.env.SENTRY_REPLAYS_SESSION_SAMPLE_RATE ?? 0.1),
    replaysOnErrorSampleRate: Number(process.env.SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE ?? 1.0)
  });

  isInitialized = true;
}

export const errorTracker = {
  captureException: (error: unknown, context?: Record<string, unknown>) => {
    if (!isInitialized) return;
    Sentry.captureException(error, {
      extra: context
    });
  },
  captureMessage: (message: string, context?: Record<string, unknown>) => {
    if (!isInitialized) return;
    Sentry.captureMessage(message, {
      extra: context
    });
  }
};

export function setSentryUser(user?: { id: string; email?: string }) {
  if (!isInitialized) return;
  Sentry.setUser(user ?? null);
}

export function addBreadcrumb(breadcrumb: Sentry.Breadcrumb) {
  if (!isInitialized) return;
  Sentry.addBreadcrumb(breadcrumb);
}
