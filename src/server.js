import Fastify from 'fastify';
import { readFile } from 'node:fs/promises';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import compress from '@fastify/compress';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import fastifyRedis from '@fastify/redis';
import sensible from '@fastify/sensible';
import { nanoid } from 'nanoid';
import { config } from './config.js';
import databasePlugin from './db/index.js';
import authPlugin from './plugins/auth.js';
import rateLimiterPlugin from './plugins/rate-limiter.js';
import errorHandlerPlugin from './plugins/error-handler.js';
import metricsPlugin from './plugins/metrics.js';
import healthRoutes from './routes/health.js';
import apiKeysRoutes from './routes/api-keys.js';
import searchV1Routes from './routes/v1/search.js';
import searchV2Routes from './routes/v2/search.js';

export async function build(opts = {}) {
  const { inMemory = false, ...fastifyOpts } = opts;

  const loggerConfig = config.env === 'production'
    ? { level: config.logLevel }
    : {
        level: config.logLevel,
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname'
          }
        }
      };

  const fastify = Fastify({
    logger: loggerConfig,
    requestIdHeader: 'x-request-id',
    requestIdLogLabel: 'request_id',
    genReqId: () => `req_${nanoid()}`,
    trustProxy: true,
    ...fastifyOpts
  });

  const useInMemory = inMemory || config.env === 'test';

  await fastify.register(sensible);

  await fastify.register(helmet, {
    global: true,
    contentSecurityPolicy: false
  });

  await fastify.register(cors, config.cors);

  await fastify.register(compress, { global: true });

  if (useInMemory) {
    const [{ newDb }, { default: RedisMock }] = await Promise.all([
      import('pg-mem'),
      import('ioredis-mock')
    ]);

    const mem = newDb({ autoCreateForeignKeyIndices: true });
    const schemaSql = await readFile(new URL('./db/schema.sql', import.meta.url), 'utf8');
    mem.public.none(schemaSql);

    const adapter = mem.adapters.createPg();
    const pool = new adapter.Pool();

    fastify.decorate('db', pool);
    fastify.addHook('onClose', async () => {
      await pool.end();
    });

    const redisClient = new RedisMock();
    fastify.decorate('redis', redisClient);
    fastify.addHook('onClose', async () => {
      redisClient.disconnect();
    });
  } else {
    await fastify.register(fastifyRedis, {
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      lazyConnect: true,
      maxRetriesPerRequest: 3
    });

    await fastify.register(databasePlugin);

    try {
      await fastify.redis.connect();
      fastify.log.info('Connected to Redis');
    } catch (err) {
      fastify.log.error({ err }, 'Failed to connect to Redis');
    }
  }

  if (config.features.enableApiDocs) {
    await fastify.register(fastifySwagger, {
      openapi: {
        openapi: '3.0.0',
        info: {
          title: 'Parts Business Finder API Gateway',
          description: 'Production-grade API Gateway with rate limiting, authentication, and API key management',
          version: '1.0.0',
          contact: {
            name: 'API Support',
            email: 'api@partsbusinessfinder.com'
          },
          license: {
            name: 'MIT',
            url: 'https://opensource.org/licenses/MIT'
          }
        },
        servers: [
          {
            url: `http://localhost:${config.port}`,
            description: 'Development server'
          }
        ],
        tags: [
          { name: 'System', description: 'System health and metrics' },
          { name: 'API Keys', description: 'API key management endpoints' },
          { name: 'Search v1', description: 'Search API version 1' },
          { name: 'Search v2', description: 'Search API version 2 (latest)' },
          { name: 'Import v1', description: 'Data import endpoints' },
          { name: 'Export v1', description: 'Data export endpoints' },
          { name: 'Query v1', description: 'Lightweight query endpoints' }
        ],
        components: {
          securitySchemes: {
            ApiKeyAuth: {
              type: 'apiKey',
              in: 'header',
              name: 'X-API-Key',
              description: 'API key for authentication (format: pbf_live_xxx or pbf_test_xxx)'
            },
            BearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
              description: 'JWT token for authentication'
            }
          }
        },
        security: [
          { ApiKeyAuth: [] },
          { BearerAuth: [] }
        ]
      }
    });

    if (config.features.enableSwaggerUi) {
      await fastify.register(fastifySwaggerUi, {
        routePrefix: '/docs',
        uiConfig: {
          docExpansion: 'list',
          deepLinking: true,
          displayRequestDuration: true
        },
        staticCSP: true,
        transformStaticCSP: (header) => header
      });
    }
  }

  await fastify.register(authPlugin);

  await fastify.register(rateLimiterPlugin);

  await fastify.register(metricsPlugin);

  await fastify.register(errorHandlerPlugin);

  await fastify.register(healthRoutes);
  await fastify.register(apiKeysRoutes);
  await fastify.register(searchV1Routes);
  await fastify.register(searchV2Routes);

  fastify.get('/api/openapi.json', {
    schema: { hide: true }
  }, async () => {
    return fastify.swagger();
  });

  fastify.get('/api/openapi.yaml', {
    schema: { hide: true }
  }, async (_req, reply) => {
    const yaml = fastify.swagger({ yaml: true });
    reply.header('Content-Type', 'application/x-yaml');
    return yaml;
  });

  fastify.addHook('onResponse', async (req, reply) => {
    const routerPath = req.routeOptions?.url;
    if (routerPath && !routerPath.startsWith('/health') && !routerPath.startsWith('/docs')) {
      const apiKeyId = req.auth?.apiKey?.id || null;
      const responseTime = reply.elapsedTime ? Math.round(reply.elapsedTime) : null;

      try {
        await fastify.db.query(
          `INSERT INTO api_request_logs 
           (request_id, api_key_id, method, path, query_params, request_headers,
            response_status, response_time_ms, ip_address, user_agent)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            req.id,
            apiKeyId,
            req.method,
            routerPath || req.url,
            req.query,
            req.headers,
            reply.statusCode,
            responseTime,
            req.ip,
            req.headers['user-agent']
          ]
        );
      } catch (err) {
        req.log.error({ err }, 'Failed to log API request');
      }
    }
  });

  return fastify;
}

export async function start() {
  const fastify = await build();

  try {
    await fastify.listen({
      host: config.host,
      port: config.port
    });

    if (config.features.enableSwaggerUi) {
      fastify.log.info(`API docs available at http://${config.host}:${config.port}/docs`);
    }
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }

  const shutdown = async (signal) => {
    fastify.log.info(`Received ${signal}, shutting down gracefully`);
    await fastify.close();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return fastify;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  start();
}
