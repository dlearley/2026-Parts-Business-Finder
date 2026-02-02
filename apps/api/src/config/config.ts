import dotenv from 'dotenv';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // PostgreSQL for dashboard metadata
  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    database: process.env.POSTGRES_DB || 'analytics_dashboard',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  },
  
  // ClickHouse for analytics data
  clickhouse: {
    host: process.env.CLICKHOUSE_HOST || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'analytics',
    request_timeout: 30000, // 30 seconds
  },
  
  // Redis for caching
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
  
  // JWT authentication
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    expiresIn: '24h',
  },
  
  // Cache settings
  cache: {
    dashboardQueryTTL: parseInt(process.env.CACHE_QUERY_TTL || '300', 10), // 5 minutes
    metricsTTL: parseInt(process.env.CACHE_METRICS_TTL || '3600', 10), // 1 hour
    maxCacheSize: parseInt(process.env.CACHE_MAX_SIZE || '1000', 10),
  },
  
  // Export settings
  export: {
    maxExportRows: parseInt(process.env.MAX_EXPORT_ROWS || '100000', 10),
    exportDir: process.env.EXPORT_DIR || '/tmp/exports',
    exportUrlTTL: parseInt(process.env.EXPORT_URL_TTL || '86400', 10), // 24 hours
  },
  
  // Alert settings
  alert: {
    checkInterval: parseInt(process.env.ALERT_CHECK_INTERVAL || '300', 10), // 5 minutes
    emailFrom: process.env.ALERT_EMAIL_FROM || 'alerts@autoparts.com',
    slackWebhook: process.env.SLACK_WEBHOOK_URL,
  },
  
  // Query limits
  query: {
    timeout: parseInt(process.env.QUERY_TIMEOUT || '30000', 10), // 30 seconds
    maxRows: parseInt(process.env.QUERY_MAX_ROWS || '1000000', 10),
    defaultLimit: parseInt(process.env.QUERY_DEFAULT_LIMIT || '1000', 10),
  },
};
