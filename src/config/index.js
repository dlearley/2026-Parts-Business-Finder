require('dotenv').config();

const config = {
  // Server Configuration
  server: {
    port: process.env.PORT || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    enableHttps: process.env.ENABLE_HTTPS === 'true',
    tlsCertPath: process.env.TLS_CERT_PATH,
    tlsKeyPath: process.env.TLS_KEY_PATH
  },

  // Database Configuration
  database: {
    url: process.env.DATABASE_URL || 'postgresql://localhost:5432/parts_finder_crm',
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379'
  },

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },

  // Webhook Security
  webhook: {
    secretKey: process.env.WEBHOOK_SECRET_KEY || 'your-webhook-secret-key',
    encryptionKey: process.env.WEBHOOK_ENCRYPTION_KEY || 'your-32-character-encryption-key',
    timeoutMs: parseInt(process.env.WEBHOOK_TIMEOUT_MS) || 30000,
    maxRetries: parseInt(process.env.WEBHOOK_MAX_RETRIES) || 7,
    retryDelays: process.env.WEBHOOK_RETRY_DELAYS ? 
      process.env.WEBHOOK_RETRY_DELAYS.split(',').map(Number) : [1, 2, 4, 8, 16, 32, 60]
  },

  // Message Queue Configuration
  messageQueue: {
    rabbitmqUrl: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
    kafkaBrokers: process.env.KAFKA_BROKERS ? 
      process.env.KAFKA_BROKERS.split(',') : ['localhost:9092']
  },

  // External Services
  externalServices: {
    partsFinderApiUrl: process.env.PARTS_FINDER_API_URL || 'http://localhost:3001',
    crmApiUrl: process.env.CRM_API_URL || 'http://localhost:3002'
  },

  // Rate Limiting
  rateLimit: {
    requestsPerHour: parseInt(process.env.RATE_LIMIT_REQUESTS_PER_HOUR) || 1000,
    webhookTier1: parseInt(process.env.WEBHOOK_RATE_LIMIT_TIER1) || 100,
    webhookTier2: parseInt(process.env.WEBHOOK_RATE_LIMIT_TIER2) || 10000,
    webhookTier3: process.env.WEBHOOK_RATE_LIMIT_TIER3 === 'unlimited' ? 
      Infinity : parseInt(process.env.WEBHOOK_RATE_LIMIT_TIER3) || 'unlimited'
  },

  // Monitoring
  monitoring: {
    logLevel: process.env.LOG_LEVEL || 'info',
    enableMetrics: process.env.ENABLE_METRICS === 'true',
    metricsPort: parseInt(process.env.METRICS_PORT) || 9090
  },

  // Lead Management
  leadManagement: {
    qualificationThreshold: parseInt(process.env.LEAD_QUALIFICATION_THRESHOLD) || 70,
    autoAssignLeads: process.env.AUTO_ASSIGN_LEADS === 'true',
    assignmentStrategy: process.env.LEAD_ASSIGNMENT_STRATEGY || 'round-robin'
  },

  // Data Retention
  retention: {
    eventRetentionDays: parseInt(process.env.EVENT_RETENTION_DAYS) || 30,
    deliveryRetentionDays: parseInt(process.env.DELIVERY_RETENTION_DAYS) || 90
  },

  // Circuit Breaker
  circuitBreaker: {
    threshold: parseInt(process.env.CIRCUIT_BREAKER_THRESHOLD) || 10,
    timeoutMs: parseInt(process.env.CIRCUIT_BREAKER_TIMEOUT_MS) || 60000
  }
};

// Validation
if (config.server.nodeEnv === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'your-super-secret-jwt-key') {
    throw new Error('JWT_SECRET must be set in production');
  }
  if (!process.env.WEBHOOK_SECRET_KEY || process.env.WEBHOOK_SECRET_KEY === 'your-webhook-secret-key') {
    throw new Error('WEBHOOK_SECRET_KEY must be set in production');
  }
}

module.exports = config;