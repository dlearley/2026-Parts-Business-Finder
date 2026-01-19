import dotenv from 'dotenv';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3000),
  logLevel: process.env.LOG_LEVEL ?? 'info',

  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d'
  },

  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number(process.env.REDIS_DB ?? 0)
  },

  cors: {
    origin: process.env.CORS_ORIGIN ?? '*',
    credentials: String(process.env.CORS_CREDENTIALS ?? 'true') === 'true'
  },

  features: {
    enableApiDocs: String(process.env.ENABLE_API_DOCS ?? 'true') === 'true',
    enableSwaggerUi: String(process.env.ENABLE_SWAGGER_UI ?? 'true') === 'true',
    enableQuotaManagement: String(process.env.ENABLE_QUOTA_MANAGEMENT ?? 'true') === 'true'
  },

  apiKeys: {
    prefix: process.env.API_KEY_PREFIX ?? 'pbf',
    length: Number(process.env.API_KEY_LENGTH ?? 32),
    rotationGraceDays: Number(process.env.API_KEY_ROTATION_GRACE_DAYS ?? 30)
  },

  rateLimiting: {
    enabled: String(process.env.RATE_LIMIT_ENABLED ?? 'true') === 'true',
    // defaults; can be overridden by tier and per-endpoint config
    defaultWindowSeconds: 60,
    tiers: {
      free: { perMinute: 100, monthlyQuota: 10000 },
      pro: { perMinute: 1000, monthlyQuota: 1000000 },
      enterprise: { perMinute: 10000, monthlyQuota: 999999999 }
    },
    endpointOverrides: {
      '/api/v1/search': { perMinute: 100 },
      '/api/v1/import': { perMinute: 10 },
      '/api/v1/export': { perMinute: 50 },
      '/api/v1/query': { perMinute: 1000 },
      '/api/v2/search': { perMinute: 100 },
      '/api/v2/import': { perMinute: 10 },
      '/api/v2/export': { perMinute: 50 },
      '/api/v2/query': { perMinute: 1000 }
    }
  }
};
