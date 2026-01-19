export default async function healthRoutes(fastify) {
  fastify.get('/healthz', {
    schema: {
      tags: ['System'],
      summary: 'Liveness probe',
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            uptime: { type: 'number' }
          }
        }
      }
    }
  }, async () => {
    return { status: 'ok', uptime: process.uptime() };
  });

  fastify.get('/readyz', {
    schema: {
      tags: ['System'],
      summary: 'Readiness probe',
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            redis: { type: 'string' },
            database: { type: 'string' }
          }
        }
      }
    }
  }, async (_req, reply) => {
    let redisStatus = 'unknown';
    let dbStatus = 'unknown';

    try {
      await fastify.redis.ping();
      redisStatus = 'ok';
    } catch {
      redisStatus = 'error';
    }

    try {
      await fastify.db.query('SELECT 1');
      dbStatus = 'ok';
    } catch {
      dbStatus = 'error';
    }

    const status = redisStatus === 'ok' && dbStatus === 'ok' ? 'ok' : 'degraded';

    if (status !== 'ok') {
      reply.code(503);
    }

    return { status, redis: redisStatus, database: dbStatus };
  });
}
