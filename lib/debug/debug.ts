export function isDebugEnabled() {
  return process.env.NODE_ENV !== 'production' || process.env.DEBUG_MODE === 'true';
}

export function getSafePublicConfig() {
  return {
    nodeEnv: process.env.NODE_ENV,
    appVersion: process.env.APP_VERSION,
    sentryEnabled: Boolean(process.env.SENTRY_DSN),
    otelEnabled: process.env.OTEL_ENABLED === 'true'
  };
}
