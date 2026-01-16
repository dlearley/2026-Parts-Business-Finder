import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

export const config = {
  // Server configuration
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'info',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  rateLimit: parseInt(process.env.RATE_LIMIT || '100', 10),

  // Database configuration
  databaseUrl: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/pbf',
  
  // JWT configuration
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'your-access-secret-min-32-chars-long',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-min-32-chars-long',
  jwtAccessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
  jwtRefreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',

  // API Key configuration
  apiKeyPrefix: process.env.API_KEY_PREFIX || 'pbf_',
  apiKeyLength: parseInt(process.env.API_KEY_LENGTH || '32', 10),

  // Password configuration
  passwordMinLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8', 10),
  passwordRequireUppercase: process.env.PASSWORD_REQUIRE_UPPERCASE === 'true',
  passwordRequireLowercase: process.env.PASSWORD_REQUIRE_LOWERCASE === 'true',
  passwordRequireNumbers: process.env.PASSWORD_REQUIRE_NUMBERS === 'true',
  passwordRequireSymbols: process.env.PASSWORD_REQUIRE_SYMBOLS === 'true',
  passwordHistoryLimit: parseInt(process.env.PASSWORD_HISTORY_LIMIT || '5', 10),

  // Rate limiting for API keys
  apiKeyRateLimit: parseInt(process.env.API_KEY_RATE_LIMIT || '1000', 10),
  apiKeyRateWindow: parseInt(process.env.API_KEY_RATE_WINDOW || '3600', 10), // 1 hour in seconds

  // Test configuration
  testDatabaseUrl: process.env.TEST_DATABASE_URL || 'postgresql://user:password@localhost:5432/pbf_test',
};