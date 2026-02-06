import client from 'prom-client';

// Create a Registry which registers the metrics
export const register = new client.Registry();

// Add a default label which is added to all metrics
register.setDefaultLabels({
  app: 'parts-business-finder-api'
});

// Enable the collection of default metrics
client.collectDefaultMetrics({ register });

// Custom HTTP metrics
export const httpRequestCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});

export const httpRequestDurationMicroseconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
});

export const httpRequestsInProgress = new client.Gauge({
  name: 'http_requests_in_progress',
  help: 'Number of HTTP requests currently in progress',
});

// Register custom metrics
register.registerMetric(httpRequestCounter);
register.registerMetric(httpRequestDurationMicroseconds);
register.registerMetric(httpRequestsInProgress);

export default {
  register,
  httpRequestCounter,
  httpRequestDurationMicroseconds,
  httpRequestsInProgress
};
