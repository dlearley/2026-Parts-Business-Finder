export const config = {
  port: parseInt(process.env.PORT || '3000'),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Stripe
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    apiVersion: process.env.STRIPE_API_VERSION || '2024-01-27',
  },

  // Database
  database: {
    url: process.env.DATABASE_URL || '',
  },

  // Redis
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  // Email
  email: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587'),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || 'noreply@partsbusinessfinder.com',
  },

  // Frontend
  frontend: {
    url: process.env.FRONTEND_URL || 'http://localhost:3001',
  },

  // Security
  security: {
    jwtSecret: process.env.JWT_SECRET || '',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    encryptionKey: process.env.ENCRYPTION_KEY || '',
  },

  // Rate limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  },

  // Feature flags
  features: {
    subscriptions: process.env.ENABLE_SUBSCRIPTIONS === 'true',
    multiCurrency: process.env.ENABLE_MULTI_CURRENCY === 'true',
    fraudDetection: process.env.ENABLE_FRAUD_DETECTION === 'true',
    vendorPayouts: process.env.ENABLE_VENDOR_PAYOUTS === 'true',
    taxCalculation: process.env.ENABLE_TAX_CALCULATION === 'true',
  },

  // Exchange rates
  exchangeRates: {
    apiKey: process.env.EXCHANGE_RATE_API_KEY || '',
    apiUrl: process.env.EXCHANGE_RATE_API_URL || '',
  },

  // Tax services
  tax: {
    taxjarApiKey: process.env.TAXJAR_API_KEY || '',
    avalaraApiKey: process.env.AVALARA_API_KEY || '',
  },
};

export default config;
