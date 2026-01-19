import dotenv from 'dotenv';
dotenv.config();

export interface Config {
  // Application
  NODE_ENV: string;
  PORT: number;
  API_VERSION: string;
  BASE_URL: string;
  
  // Database
  DATABASE_URL: string;
  DB_POOL_MIN: number;
  DB_POOL_MAX: number;
  DB_TIMEOUT: number;
  
  // Redis/Cache
  REDIS_URL: string;
  REDIS_PASSWORD: string;
  CACHE_TTL: number;
  
  // Message Queue
  RABBITMQ_URL: string;
  RABBITMQ_QUEUE: string;
  
  // Logging
  LOG_LEVEL: string;
  LOG_DIR: string;
  LOG_RETENTION_DAYS: number;
  LOG_SAMPLE_RATE: number;
  
  // Metrics
  METRICS_PORT: number;
  METRICS_PATH: string;
  METRICS_RETENTION_DAYS: number;
  
  // Tracing
  JAEGER_ENDPOINT: string;
  JAEGER_SERVICE_NAME: string;
  TRACE_SAMPLING_RATE: number;
  
  // Security
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  BCRYPT_ROUNDS: number;
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX: number;
  
  // External Services
  AUTH_SERVICE_URL: string;
  SEARCH_SERVICE_URL: string;
  EMAIL_SERVICE_URL: string;
  NOTIFICATION_SERVICE_URL: string;
  
  // Monitoring
  HEALTH_CHECK_INTERVAL: number;
  HEALTH_CHECK_TIMEOUT: number;
  CIRCUIT_BREAKER_THRESHOLD: number;
  CIRCUIT_BREAKER_TIMEOUT: number;
  RETRY_MAX_ATTEMPTS: number;
  RETRY_INITIAL_DELAY: number;
  RETRY_MAX_DELAY: number;
  
  // SLOs
  API_AVAILABILITY_SLO: number;
  API_LATENCY_P95_SLO: number;
  API_LATENCY_P99_SLO: number;
  API_ERROR_RATE_SLO: number;
  DB_AVAILABILITY_SLO: number;
  DB_READ_LATENCY_P95_SLO: number;
  DB_WRITE_LATENCY_P95_SLO: number;
  
  // Alerts
  SLACK_WEBHOOK_URL: string;
  PAGERDUTY_INTEGRATION_KEY: string;
  ALERT_EMAIL_FROM: string;
  ALERT_EMAIL_TO: string;
  
  // Storage
  UPLOAD_DIR: string;
  MAX_FILE_SIZE: number;
  ALLOWED_FILE_TYPES: string[];
  
  // Monitoring thresholds
  CPU_THRESHOLD: number;
  MEMORY_THRESHOLD: number;
  DISK_THRESHOLD: number;
  DISK_WARNING_THRESHOLD: number;
}

export const config: Config = {
  // Application
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3000', 10),
  API_VERSION: process.env.API_VERSION || 'v1',
  BASE_URL: process.env.BASE_URL || 'http://localhost:3000',
  
  // Database
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://localhost:5432/parts_finder',
  DB_POOL_MIN: parseInt(process.env.DB_POOL_MIN || '2', 10),
  DB_POOL_MAX: parseInt(process.env.DB_POOL_MAX || '20', 10),
  DB_TIMEOUT: parseInt(process.env.DB_TIMEOUT || '30000', 10),
  
  // Redis/Cache
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || '',
  CACHE_TTL: parseInt(process.env.CACHE_TTL || '3600', 10),
  
  // Message Queue
  RABBITMQ_URL: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
  RABBITMQ_QUEUE: process.env.RABBITMQ_QUEUE || 'parts_finder_queue',
  
  // Logging
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  LOG_DIR: process.env.LOG_DIR || './logs',
  LOG_RETENTION_DAYS: parseInt(process.env.LOG_RETENTION_DAYS || '30', 10),
  LOG_SAMPLE_RATE: parseFloat(process.env.LOG_SAMPLE_RATE || '1.0'),
  
  // Metrics
  METRICS_PORT: parseInt(process.env.METRICS_PORT || '9090', 10),
  METRICS_PATH: process.env.METRICS_PATH || '/metrics',
  METRICS_RETENTION_DAYS: parseInt(process.env.METRICS_RETENTION_DAYS || '15', 10),
  
  // Tracing
  JAEGER_ENDPOINT: process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces',
  JAEGER_SERVICE_NAME: process.env.JAEGER_SERVICE_NAME || 'parts-finder-api',
  TRACE_SAMPLING_RATE: parseFloat(process.env.TRACE_SAMPLING_RATE || '0.1'),
  
  // Security
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  BCRYPT_ROUNDS: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  
  // External Services
  AUTH_SERVICE_URL: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
  SEARCH_SERVICE_URL: process.env.SEARCH_SERVICE_URL || 'http://localhost:3002',
  EMAIL_SERVICE_URL: process.env.EMAIL_SERVICE_URL || 'http://localhost:3003',
  NOTIFICATION_SERVICE_URL: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3004',
  
  // Monitoring
  HEALTH_CHECK_INTERVAL: parseInt(process.env.HEALTH_CHECK_INTERVAL || '10000', 10),
  HEALTH_CHECK_TIMEOUT: parseInt(process.env.HEALTH_CHECK_TIMEOUT || '5000', 10),
  CIRCUIT_BREAKER_THRESHOLD: parseInt(process.env.CIRCUIT_BREAKER_THRESHOLD || '5', 10),
  CIRCUIT_BREAKER_TIMEOUT: parseInt(process.env.CIRCUIT_BREAKER_TIMEOUT || '30000', 10),
  RETRY_MAX_ATTEMPTS: parseInt(process.env.RETRY_MAX_ATTEMPTS || '3', 10),
  RETRY_INITIAL_DELAY: parseInt(process.env.RETRY_INITIAL_DELAY || '100', 10),
  RETRY_MAX_DELAY: parseInt(process.env.RETRY_MAX_DELAY || '5000', 10),
  
  // SLOs
  API_AVAILABILITY_SLO: parseFloat(process.env.API_AVAILABILITY_SLO || '99.95'),
  API_LATENCY_P95_SLO: parseInt(process.env.API_LATENCY_P95_SLO || '500', 10),
  API_LATENCY_P99_SLO: parseInt(process.env.API_LATENCY_P99_SLO || '2000', 10),
  API_ERROR_RATE_SLO: parseFloat(process.env.API_ERROR_RATE_SLO || '0.1'),
  DB_AVAILABILITY_SLO: parseFloat(process.env.DB_AVAILABILITY_SLO || '99.95'),
  DB_READ_LATENCY_P95_SLO: parseInt(process.env.DB_READ_LATENCY_P95_SLO || '100', 10),
  DB_WRITE_LATENCY_P95_SLO: parseInt(process.env.DB_WRITE_LATENCY_P95_SLO || '200', 10),
  
  // Alerts
  SLACK_WEBHOOK_URL: process.env.SLACK_WEBHOOK_URL || '',
  PAGERDUTY_INTEGRATION_KEY: process.env.PAGERDUTY_INTEGRATION_KEY || '',
  ALERT_EMAIL_FROM: process.env.ALERT_EMAIL_FROM || 'alerts@parts-finder.com',
  ALERT_EMAIL_TO: process.env.ALERT_EMAIL_TO || 'ops@parts-finder.com',
  
  // Storage
  UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
  MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10), // 10MB
  ALLOWED_FILE_TYPES: (process.env.ALLOWED_FILE_TYPES || 'jpg,jpeg,png,gif,pdf,doc,docx,xls,xlsx').split(','),
  
  // Monitoring thresholds
  CPU_THRESHOLD: parseInt(process.env.CPU_THRESHOLD || '80', 10),
  MEMORY_THRESHOLD: parseInt(process.env.MEMORY_THRESHOLD || '85', 10),
  DISK_THRESHOLD: parseInt(process.env.DISK_THRESHOLD || '90', 10),
  DISK_WARNING_THRESHOLD: parseInt(process.env.DISK_WARNING_THRESHOLD || '80', 10)
};

// Validation
const requiredEnvVars = [
  'JWT_SECRET'
];

if (config.NODE_ENV === 'production') {
  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
  }
}

export default config;