import Joi from 'joi';

// Server configuration schema
const serverConfigSchema = Joi.object({
  nodeEnv: Joi.string().valid('development', 'production', 'test').default('development'),
  port: Joi.number().port().default(3000),
  host: Joi.string().ip().default('0.0.0.0'),
});

// Database configuration schema
const databaseConfigSchema = Joi.object({
  url: Joi.string().uri().required(),
});

// JWT configuration schema
const jwtConfigSchema = Joi.object({
  accessSecret: Joi.string().min(32).required(),
  refreshSecret: Joi.string().min(32).required(),
  accessExpiresIn: Joi.string().default('15m'),
  refreshExpiresIn: Joi.string().default('7d'),
  algorithm: Joi.string().valid('HS256', 'HS384', 'HS512').default('HS256'),
  issuer: Joi.string().default('https://pbf.app'),
  audience: Joi.string().default('pbf-api'),
});

// Password policy configuration schema
const passwordConfigSchema = Joi.object({
  minLength: Joi.number().min(8).max(128).default(12),
  requireUppercase: Joi.boolean().default(true),
  requireLowercase: Joi.boolean().default(true),
  requireNumbers: Joi.boolean().default(true),
  requireSymbols: Joi.boolean().default(true),
  maxFailedAttempts: Joi.number().min(1).default(3),
  lockoutDuration: Joi.number().default(15 * 60 * 1000), // 15 minutes
  expirationDays: Joi.number().min(0).default(90),
  historyCount: Joi.number().min(0).default(5),
});

// Rate limiting configuration schema
const rateLimitConfigSchema = Joi.object({
  windowMs: Joi.number().default(15 * 60 * 1000), // 15 minutes
  max: Joi.number().default(100),
  authWindowMs: Joi.number().default(15 * 60 * 1000),
  authMax: Joi.number().default(5),
  refreshWindowMs: Joi.number().default(60 * 60 * 1000), // 1 hour
  refreshMax: Joi.number().default(60),
});

// Email configuration schema
const emailConfigSchema = Joi.object({
  host: Joi.string().allow('').default(''),
  port: Joi.number().port().default(587),
  user: Joi.string().allow('').default(''),
  pass: Joi.string().allow('').default(''),
  secure: Joi.boolean().default(false),
  from: Joi.string().email().default('noreply@pbf.app'),
  name: Joi.string().default('Parts Business Finder'),
});

// Logging configuration schema
const loggingConfigSchema = Joi.object({
  level: Joi.string().valid('error', 'warn', 'info', 'debug').default('info'),
  format: Joi.string().valid('json', 'simple').default('json'),
});

// CORS configuration schema
const corsConfigSchema = Joi.object({
  corsOrigin: Joi.string().uri().default('http://localhost:3001'),
  corsCredentials: Joi.boolean().default(true),
});

// Security configuration schema
const securityConfigSchema = Joi.object({
  bcryptCostFactor: Joi.number().min(10).max(14).default(12),
  tokenBlacklistCleanupInterval: Joi.number().default(86400000), // 24 hours
});

export interface ServerConfig {
  nodeEnv: string;
  port: number;
  host: string;
}

export interface DatabaseConfig {
  url: string;
}

export interface JwtConfig {
  accessSecret: string;
  refreshSecret: string;
  accessExpiresIn: string;
  refreshExpiresIn: string;
  algorithm: string;
  issuer: string;
  audience: string;
}

export interface PasswordConfig {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  maxFailedAttempts: number;
  lockoutDuration: number;
  expirationDays: number;
  historyCount: number;
}

export interface RateLimitConfig {
  windowMs: number;
  max: number;
  authWindowMs: number;
  authMax: number;
  refreshWindowMs: number;
  refreshMax: number;
}

export interface EmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  secure: boolean;
  from: string;
  name: string;
}

export interface LoggingConfig {
  level: 'error' | 'warn' | 'info' | 'debug';
  format: 'json' | 'simple';
}

export interface CorsConfig {
  corsOrigin: string;
  corsCredentials: boolean;
}

export interface SecurityConfig {
  bcryptCostFactor: number;
  tokenBlacklistCleanupInterval: number;
}

// Main configuration interface
export interface AppConfig {
  server: ServerConfig;
  database: DatabaseConfig;
  jwt: JwtConfig;
  password: PasswordConfig;
  rateLimit: RateLimitConfig;
  email: EmailConfig;
  logging: LoggingConfig;
  cors: CorsConfig;
  security: SecurityConfig;
}

// Function to load and validate configuration
export function loadConfig(): AppConfig {
  const config = {
    server: {
      nodeEnv: process.env.NODE_ENV || 'development',
      port: parseInt(process.env.PORT || '3000', 10),
      host: process.env.HOST || '0.0.0.0',
    },
    database: {
      url: process.env.DATABASE_URL || '',
    },
    jwt: {
      accessSecret: process.env.JWT_ACCESS_SECRET || '',
      refreshSecret: process.env.JWT_REFRESH_SECRET || '',
      accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '60m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
      algorithm: process.env.JWT_ALGORITHM || 'HS256',
      issuer: process.env.JWT_ISSUER || 'https://pbf.app',
      audience: process.env.JWT_AUDIENCE || 'pbf-api',
    },
    password: {
      minLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '12', 10),
      requireUppercase: process.env.PASSWORD_REQUIRE_UPPERCASE === 'true',
      requireLowercase: process.env.PASSWORD_REQUIRE_LOWERCASE === 'true',
      requireNumbers: process.env.PASSWORD_REQUIRE_NUMBERS === 'true',
      requireSymbols: process.env.PASSWORD_REQUIRE_SYMBOLS === 'true',
      maxFailedAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS || '3', 10),
      lockoutDuration: parseInt(process.env.ACCOUNT_LOCKOUT_DURATION || '900000', 10),
      expirationDays: parseInt(process.env.PASSWORD_EXPIRATION_DAYS || '90', 10),
      historyCount: parseInt(process.env.PASSWORD_HISTORY_COUNT || '5', 10),
    },
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
      max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
      authWindowMs: parseInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS || '900000', 10),
      authMax: parseInt(process.env.RATE_LIMIT_AUTH_MAX_REQUESTS || '5', 10),
      refreshWindowMs: parseInt(process.env.RATE_LIMIT_REFRESH_WINDOW_MS || '3600000', 10),
      refreshMax: parseInt(process.env.RATE_LIMIT_REFRESH_MAX_REQUESTS || '60', 10),
    },
    email: {
      host: process.env.SMTP_HOST || '',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      secure: process.env.SMTP_SECURE === 'true',
      from: process.env.EMAIL_FROM || 'noreply@pbf.app',
      name: process.env.EMAIL_NAME || 'Parts Business Finder',
    },
    logging: {
      level: (process.env.LOG_LEVEL as 'error' | 'warn' | 'info' | 'debug') || 'info',
      format: (process.env.LOG_FORMAT as 'json' | 'simple') || 'json',
    },
    cors: {
      corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3001',
      corsCredentials: process.env.CORS_CREDENTIALS !== 'false',
    },
    security: {
      bcryptCostFactor: parseInt(process.env.BCRYPT_COST_FACTOR || '12', 10),
      tokenBlacklistCleanupInterval: parseInt(process.env.TOKEN_BLACKLIST_CLEANUP_INTERVAL || '86400000', 10),
    },
  };

  // Validate configuration
  const { error } = Joi.object({
    server: serverConfigSchema,
    database: databaseConfigSchema,
    jwt: jwtConfigSchema,
    password: passwordConfigSchema,
    rateLimit: rateLimitConfigSchema,
    email: emailConfigSchema,
    logging: loggingConfigSchema,
    cors: corsConfigSchema,
    security: securityConfigSchema,
  }).validate(config);

  if (error) {
    throw new Error(`Configuration validation error: ${error.message}`);
  }

  // Validate critical secrets
  if (config.jwt.accessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters long');
  }
  if (config.jwt.refreshSecret.length < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 characters long');
  }

  return config;
}

// Export singleton config instance
export const config = loadConfig();
