import dotenv from 'dotenv';

dotenv.config();

export const config = {
  app: {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '3000', 10),
    logLevel: process.env.LOG_LEVEL || 'info',
  },

  elasticsearch: {
    node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
    username: process.env.ELASTICSEARCH_USERNAME || 'elastic',
    password: process.env.ELASTICSEARCH_PASSWORD || 'changeme',
    maxRetries: parseInt(process.env.ELASTICSEARCH_MAX_RETRIES || '3', 10),
    requestTimeout: parseInt(process.env.ELASTICSEARCH_REQUEST_TIMEOUT || '30000', 10),
    connectionPoolMin: parseInt(process.env.ELASTICSEARCH_CONNECTION_POOL_MIN || '10', 10),
    connectionPoolMax: parseInt(process.env.ELASTICSEARCH_CONNECTION_POOL_MAX || '100', 10),
  },

  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    database: process.env.POSTGRES_DATABASE || 'parts_business_finder',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'changeme',
    replicationSlot: process.env.POSTGRES_REPLICATION_SLOT || 'search_cdc_slot',
    publication: process.env.POSTGRES_PUBLICATION || 'search_publication',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    ttl: parseInt(process.env.REDIS_TTL || '600', 10),
  },

  search: {
    defaultLimit: parseInt(process.env.SEARCH_DEFAULT_LIMIT || '20', 10),
    maxLimit: parseInt(process.env.SEARCH_MAX_LIMIT || '100', 10),
    timeout: parseInt(process.env.SEARCH_TIMEOUT || '5000', 10),
    cacheTTL: parseInt(process.env.SEARCH_CACHE_TTL || '300', 10),
    autocompleteTTL: parseInt(process.env.SEARCH_AUTOCOMPLETE_TTL || '3600', 10),
    suggestionLimit: parseInt(process.env.SEARCH_SUGGESTION_LIMIT || '10', 10),
  },

  index: {
    shards: parseInt(process.env.INDEX_SHARDS || '3', 10),
    replicas: parseInt(process.env.INDEX_REPLICAS || '1', 10),
    refreshInterval: process.env.INDEX_REFRESH_INTERVAL || '30s',
    maxResultWindow: parseInt(process.env.INDEX_MAX_RESULT_WINDOW || '10000', 10),
    maxTermsCount: parseInt(process.env.INDEX_MAX_TERMS_COUNT || '65536', 10),
  },

  reindex: {
    batchSize: parseInt(process.env.REINDEX_BATCH_SIZE || '1000', 10),
    concurrency: parseInt(process.env.REINDEX_CONCURRENCY || '4', 10),
    timeout: parseInt(process.env.REINDEX_TIMEOUT || '1800000', 10),
  },

  security: {
    jwtSecret: process.env.JWT_SECRET || 'your-jwt-secret-key-change-this',
    encryptionKey: process.env.ENCRYPTION_KEY || 'your-32-char-encryption-key',
  },

  monitoring: {
    enableSearchAnalytics: process.env.ENABLE_SEARCH_ANALYTICS === 'true',
    slowQueryThreshold: parseInt(process.env.SLOW_QUERY_THRESHOLD || '1000', 10),
    enablePerformanceMonitoring: process.env.ENABLE_PERFORMANCE_MONITORING === 'true',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },
} as const;

export type Config = typeof config;
