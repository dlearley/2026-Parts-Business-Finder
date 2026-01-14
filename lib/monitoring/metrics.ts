import {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics
} from 'prom-client';

export const metricsRegistry = new Registry();

metricsRegistry.setDefaultLabels({
  app: 'parts-business-finder',
  env: process.env.NODE_ENV ?? 'development'
});

collectDefaultMetrics({
  register: metricsRegistry,
  prefix: 'app_',
  gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2]
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'] as const,
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5]
});

export const httpRequestTotal = new Counter({
  name: 'http_request_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'] as const
});

export const httpErrorTotal = new Counter({
  name: 'http_error_total',
  help: 'Total number of HTTP error responses',
  labelNames: ['method', 'route', 'status_code', 'error_code'] as const
});

export const activeSessions = new Gauge({
  name: 'active_sessions',
  help: 'Approximate number of active user sessions'
});

metricsRegistry.registerMetric(httpRequestDuration);
metricsRegistry.registerMetric(httpRequestTotal);
metricsRegistry.registerMetric(httpErrorTotal);
metricsRegistry.registerMetric(activeSessions);

export function observeHttpRequest(params: {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  errorCode?: string;
}) {
  const labels = {
    method: params.method,
    route: params.route,
    status_code: String(params.statusCode)
  };

  httpRequestDuration.labels(labels.method, labels.route, labels.status_code).observe(params.durationMs / 1000);
  httpRequestTotal.labels(labels.method, labels.route, labels.status_code).inc();

  if (params.statusCode >= 400) {
    httpErrorTotal
      .labels(labels.method, labels.route, labels.status_code, params.errorCode ?? 'UNKNOWN')
      .inc();
  }
}
