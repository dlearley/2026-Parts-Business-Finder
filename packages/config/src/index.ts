import { z } from 'zod';
import { AppConfig, DatabaseConfig, ServerConfig, JwtConfig, SecurityConfig } from '@pbf/types';

// Environment validation schema
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  
  // Server configuration
  PORT: z.string().transform(Number).default('3000'),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  RATE_LIMIT_WINDOW_MS: z.string().transform(Number).default('900000'), // 15 minutes
  RATE_LIMIT_MAX: z.string().transform(Number).default('100'),
  BODY_LIMIT: z.string().default('10mb'),
  
  // Database configuration
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid PostgreSQL connection string'),
  DB_POOL_SIZE: z.string().transform(Number).default('10'),
  DB_SSL: z.string().transform(Boolean).default('false'),
  DB_LOGGING: z.string().transform(Boolean).default('true'),
  
  // Redis configuration (optional)
  REDIS_URL: z.string().optional(),
  REDIS_TTL: z.string().transform(Number).default('3600'),
  REDIS_RETRY_ATTEMPTS: z.string().transform(Number).default('3'),
  
  // JWT configuration
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  
  // Security configuration
  BCRYPT_ROUNDS: z.string().transform(Number).default('12'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  ENCRYPTION_KEY: z.string().min(32, 'ENCRYPTION_KEY must be at least 32 characters'),
  
  // Logging configuration
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  LOG_FORMAT: z.enum(['json', 'text']).default('text'),
});

// Load and validate environment variables
function loadEnvironment(): z.infer<typeof envSchema> {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join('\n');
      throw new Error(`Environment validation failed:\n${missingVars}`);
    }
    throw error;
  }
}

// Build database configuration
function buildDatabaseConfig(env: z.infer<typeof envSchema>): DatabaseConfig {
  return {
    url: env.DATABASE_URL,
    poolSize: env.DB_POOL_SIZE,
    ssl: env.DB_SSL,
    logging: env.DB_LOGGING,
  };
}

// Build server configuration
function buildServerConfig(env: z.infer<typeof envSchema>): ServerConfig {
  const corsOrigins = env.CORS_ORIGINS.split(',').map(origin => origin.trim());
  
  return {
    port: env.PORT,
    host: env.HOST,
    corsOrigins,
    rateLimit: {
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
    },
    bodyLimit: env.BODY_LIMIT,
  };
}

// Build JWT configuration
function buildJwtConfig(env: z.infer<typeof envSchema>): JwtConfig {
  return {
    secret: env.JWT_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
    refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  };
}

// Build security configuration
function buildSecurityConfig(env: z.infer<typeof envSchema>): SecurityConfig {
  return {
    bcryptRounds: env.BCRYPT_ROUNDS,
    sessionSecret: env.SESSION_SECRET,
    encryptionKey: env.ENCRYPTION_KEY,
  };
}

// Main configuration loader
export function loadConfig(): AppConfig {
  const env = loadEnvironment();
  
  const config: AppConfig = {
    nodeEnv: env.NODE_ENV,
    server: buildServerConfig(env),
    database: buildDatabaseConfig(env),
    redis: env.REDIS_URL ? {
      url: env.REDIS_URL,
      ttl: env.REDIS_TTL,
      retryAttempts: env.REDIS_RETRY_ATTEMPTS,
    } : undefined,
    jwt: buildJwtConfig(env),
    security: buildSecurityConfig(env),
    logging: {
      level: env.LOG_LEVEL,
      format: env.LOG_FORMAT,
    },
  };
  
  return config;
}

// Environment-specific configurations
export const developmentConfig: Partial<AppConfig> = {
  logging: {
    level: 'debug',
    format: 'text',
  },
};

export const testConfig: Partial<AppConfig> = {
  nodeEnv: 'test',
  database: {
    url: 'postgresql://postgres:postgres@localhost:5432/pbf_test?schema=public',
    poolSize: 5,
    ssl: false,
    logging: false,
  },
  logging: {
    level: 'error',
    format: 'text',
  },
};

export const productionConfig: Partial<AppConfig> = {
  nodeEnv: 'production',
  logging: {
    level: 'warn',
    format: 'json',
  },
};

// Configuration validation
export function validateConfig(config: AppConfig): boolean {
  const requiredFields = [
    'server',
    'database',
    'jwt',
    'security',
    'logging',
  ];
  
  for (const field of requiredFields) {
    if (!(field in config)) {
      throw new Error(`Missing required configuration field: ${field}`);
    }
  }
  
  // Validate database URL
  if (!config.database.url) {
    throw new Error('DATABASE_URL is required');
  }
  
  // Validate JWT secrets
  if (!config.jwt.secret || config.jwt.secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }
  
  // Validate security configuration
  if (!config.security.sessionSecret || config.security.sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters');
  }
  
  return true;
}

// Export the default configuration instance
export const config = loadConfig();
validateConfig(config);

export default config;