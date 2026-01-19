import fp from 'fastify-plugin';
import client from 'prom-client';

async function metricsPlugin(fastify) {
  client.collectDefaultMetrics();

  const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
  });

  const httpRequestTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code']
  });

  fastify.decorate('metrics', {
    httpRequestDuration,
    httpRequestTotal
  });

  fastify.addHook('onResponse', async (req, reply) => {
    const route = req.routeOptions?.url || req.url.split('?')[0];
    const labels = {
      method: req.method,
      route,
      status_code: reply.statusCode
    };

    httpRequestTotal.inc(labels);

    if (req.startTime) {
      const durationSeconds = (Date.now() - req.startTime) / 1000;
      httpRequestDuration.observe(labels, durationSeconds);
    }
  });

  fastify.addHook('onRequest', async (req) => {
    req.startTime = Date.now();
  });

  fastify.get('/metrics', {
    schema: {
      hide: true,
      description: 'Prometheus metrics endpoint'
    }
  }, async (_req, reply) => {
    reply.header('Content-Type', client.register.contentType);
    return client.register.metrics();
  });
}

export default fp(metricsPlugin);
