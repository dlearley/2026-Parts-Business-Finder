# Environment Configuration Guide

This document provides a comprehensive guide to environment configuration for the 2026 Parts Business Finder application.

## 📋 Environment Overview

The application uses environment variables for configuration, with validation powered by Zod. All environment variables are loaded and validated at startup, ensuring configuration consistency across different environments.

### Environment Files

```
.env                    # Local development (not committed)
.env.example           # Template for required variables
.env.development      # Development-specific overrides
.env.test             # Test environment
.env.staging          # Staging environment
.env.production       # Production environment (never committed)
```

## ⚙️ Configuration Structure

### Environment Validation Schema

All environment variables are validated against a Zod schema that ensures:
- **Required variables** are present
- **Data types** are correct
- **Constraints** are met (e.g., minimum string length)
- **Default values** are applied when possible

### Configuration Loading Flow

1. **Load from process.env** - Environment variables
2. **Validate with Zod** - Type checking and constraints
3. **Apply defaults** - Fill missing optional values
4. **Type casting** - Convert strings to appropriate types
5. **Validation** - Ensure configuration integrity
6. **Export as config** - Available throughout the application

## 🔧 Environment Variables

### Application Environment

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `NODE_ENV` | enum | `development` | Application environment |
| | | | `development` - Development with detailed logging |
| | | | `test` - Test environment |
| | | | `production` - Production deployment |

### Server Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `PORT` | number | `3000` | HTTP server port |
| `HOST` | string | `0.0.0.0` | Server host address |
| `CORS_ORIGINS` | string | `http://localhost:3000,http://localhost:3001` | Allowed CORS origins |
| `RATE_LIMIT_WINDOW_MS` | number | `900000` | Rate limiting window (15 minutes) |
| `RATE_LIMIT_MAX` | number | `100` | Max requests per window |
| `BODY_LIMIT` | string | `10mb` | Request body size limit |

### Database Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `DATABASE_URL` | string | **Required** | PostgreSQL connection string |
| `DB_POOL_SIZE` | number | `10` | Database connection pool size |
| `DB_SSL` | boolean | `false` | Enable SSL for database connections |
| `DB_LOGGING` | boolean | `true` | Enable database query logging |

#### Database URL Format

```bash
# Development
postgresql://postgres:postgres@localhost:5432/pbf_dev?schema=public

# Production
postgresql://username:password@host:5432/database?schema=public&sslmode=require

# With connection parameters
postgresql://user:pass@host:5432/db?sslmode=require&connection_limit=10&pool_timeout=30
```

### Redis Configuration (Optional)

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `REDIS_URL` | string | *Optional* | Redis connection URL |
| `REDIS_TTL` | number | `3600` | Default TTL for cached data (seconds) |
| `REDIS_RETRY_ATTEMPTS` | number | `3` | Redis connection retry attempts |

#### Redis URL Format

```bash
# Local development
redis://localhost:6379

# With authentication
redis://username:password@localhost:6379

# Redis Cloud
redis://default:password@redis-host:port

# Cluster setup
redis://node1:port,node2:port,node3:port
```

### JWT Authentication

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `JWT_SECRET` | string | **Required** | Secret key for JWT signing (min 32 chars) |
| `JWT_REFRESH_SECRET` | string | **Required** | Secret for refresh tokens (min 32 chars) |
| `JWT_EXPIRES_IN` | string | `15m` | Access token expiration time |
| `JWT_REFRESH_EXPIRES_IN` | string | `7d` | Refresh token expiration time |

#### Token Expiration Format

```bash
# Examples of valid expiration times
JWT_EXPIRES_IN=15m      # 15 minutes
JWT_EXPIRES_IN=1h       # 1 hour
JWT_EXPIRES_IN=7d       # 7 days
JWT_EXPIRES_IN=30s      # 30 seconds
```

### Security Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `BCRYPT_ROUNDS` | number | `12` | Bcrypt hash rounds (4-31) |
| `SESSION_SECRET` | string | **Required** | Session encryption key (min 32 chars) |
| `ENCRYPTION_KEY` | string | **Required** | Data encryption key (min 32 chars) |

### Logging Configuration

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `LOG_LEVEL` | enum | `info` | Logging verbosity level |
| | | | `error` - Only errors |
| | | | `warn` - Errors and warnings |
| | | | `info` - General information |
| | | | `debug` - Detailed debugging |
| `LOG_FORMAT` | enum | `text` | Log output format |
| | | | `text` - Human-readable text |
| | | | `json` - Structured JSON |

## 🔐 Security Considerations

### Required Secrets

**Never commit these secrets to version control:**

1. **`JWT_SECRET`** - Generate a strong 64+ character secret
2. **`JWT_REFRESH_SECRET`** - Generate a strong 64+ character secret  
3. **`SESSION_SECRET`** - Generate a strong 64+ character secret
4. **`ENCRYPTION_KEY`** - Generate a strong 64+ character secret
5. **`DATABASE_URL`** - Use strong database credentials

### Secret Generation

```bash
# Generate secure secrets (Linux/macOS)
openssl rand -base64 64

# Generate with Node.js
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"

# Generate with Python
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

### Environment-Specific Security

#### Development
- Use **simple secrets** for convenience
- Enable **verbose logging**
- Allow **localhost CORS** origins
- Use **local database** with simple credentials

#### Production
- Use **strong, unique secrets** for each environment
- Enable **SSL/TLS** for all connections
- Restrict **CORS origins** to known domains
- Use **environment-specific** databases
- Enable **audit logging**

## 🌍 Environment Setup

### Development Environment

```bash
# .env
NODE_ENV=development
PORT=3000
HOST=0.0.0.0

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pbf_dev?schema=public
DB_POOL_SIZE=10
DB_SSL=false
DB_LOGGING=true

# Optional Redis
REDIS_URL=redis://localhost:6379

# JWT Secrets (use development-friendly values)
JWT_SECRET=dev_jwt_secret_key_minimum_32_characters_long_for_development_only
JWT_REFRESH_SECRET=dev_jwt_refresh_secret_key_minimum_32_characters_long_for_development
SESSION_SECRET=dev_session_secret_key_minimum_32_characters_long_for_development
ENCRYPTION_KEY=dev_encryption_key_minimum_32_characters_long_for_development_only

# Security
BCRYPT_ROUNDS=12

# Logging
LOG_LEVEL=debug
LOG_FORMAT=text

# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:8080

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
```

### Test Environment

```bash
# .env.test
NODE_ENV=test
PORT=3000

# Test database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pbf_test?schema=public
DB_POOL_SIZE=5
DB_SSL=false
DB_LOGGING=false

# No Redis in test (optional)
# REDIS_URL=

# Test secrets (predictable for testing)
JWT_SECRET=test_jwt_secret_key_minimum_32_characters_long_for_testing_only
JWT_REFRESH_SECRET=test_jwt_refresh_secret_key_minimum_32_characters_long_for_testing
SESSION_SECRET=test_session_secret_key_minimum_32_characters_long_for_testing
ENCRYPTION_KEY=test_encryption_key_minimum_32_characters_long_for_testing_only

# Minimal logging in tests
LOG_LEVEL=error
LOG_FORMAT=text

# Test CORS (very permissive)
CORS_ORIGINS=*

# Stricter rate limits for testing
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=1000
```

### Staging Environment

```bash
# .env.staging
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Staging database with SSL
DATABASE_URL=postgresql://username:password@staging-db.host:5432/pbf_staging?schema=public&sslmode=require
DB_POOL_SIZE=15
DB_SSL=true
DB_LOGGING=true

# Redis for caching
REDIS_URL=redis://username:password@staging-redis.host:6379

# Strong secrets
JWT_SECRET=<generate_strong_secret>
JWT_REFRESH_SECRET=<generate_strong_secret>
SESSION_SECRET=<generate_strong_secret>
ENCRYPTION_KEY=<generate_strong_secret>

# Security
BCRYPT_ROUNDS=12

# Production-level logging
LOG_LEVEL=info
LOG_FORMAT=json

# Staging CORS
CORS_ORIGINS=https://staging-app.company.com,https://staging-api.company.com

# Rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=1000
```

### Production Environment

```bash
# .env.production
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Production database
DATABASE_URL=postgresql://username:password@prod-db.company.com:5432/pbf_prod?schema=public&sslmode=require&connection_limit=20&pool_timeout=30
DB_POOL_SIZE=20
DB_SSL=true
DB_LOGGING=false

# Redis cluster
REDIS_URL=redis://prod-redis-cluster.company.com:6379

# Extremely strong secrets (use secrets management)
JWT_SECRET=<from_secrets_manager>
JWT_REFRESH_SECRET=<from_secrets_manager>
SESSION_SECRET=<from_secrets_manager>
ENCRYPTION_KEY=<from_secrets_manager>

# Security hardening
BCRYPT_ROUNDS=12

# Minimal logging
LOG_LEVEL=warn
LOG_FORMAT=json

# Production CORS (restrictive)
CORS_ORIGINS=https://app.company.com,https://api.company.com

# Production rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=10000
BODY_LIMIT=5mb
```

## 🛠️ Configuration Management

### Using the Config

```typescript
import { config } from '@pbf/config';

// Access configuration
const port = config.server.port;
const dbUrl = config.database.url;
const jwtSecret = config.jwt.secret;
const logLevel = config.logging.level;

// Type-safe configuration
if (config.nodeEnv === 'development') {
  console.log('Development mode');
}

// Environment-specific logic
switch (config.nodeEnv) {
  case 'development':
    // Development-specific setup
    break;
  case 'test':
    // Test-specific setup
    break;
  case 'production':
    // Production-specific setup
    break;
}
```

### Configuration Validation

```typescript
import { loadConfig, validateConfig } from '@pbf/config';

try {
  const config = loadConfig();
  validateConfig(config);
  console.log('✅ Configuration is valid');
} catch (error) {
  console.error('❌ Configuration validation failed:', error.message);
  process.exit(1);
}
```

### Environment-Specific Configurations

```typescript
import { developmentConfig, testConfig, productionConfig } from '@pbf/config';

function getEnvironmentConfig() {
  const env = process.env.NODE_ENV || 'development';
  
  switch (env) {
    case 'test':
      return testConfig;
    case 'production':
      return productionConfig;
    default:
      return developmentConfig;
  }
}
```

## 🔄 Environment Switching

### Development to Production

1. **Update environment variables**
2. **Generate strong secrets**
3. **Enable SSL connections**
4. **Update CORS origins**
5. **Configure production database**
6. **Set up monitoring**
7. **Enable security headers**

### Continuous Deployment

```yaml
# Example GitHub Actions environment setup
- name: Setup Environment
  run: |
    echo "NODE_ENV=production" >> $GITHUB_ENV
    echo "DATABASE_URL=${{ secrets.DATABASE_URL }}" >> $GITHUB_ENV
    echo "JWT_SECRET=${{ secrets.JWT_SECRET }}" >> $GITHUB_ENV
    echo "JWT_REFRESH_SECRET=${{ secrets.JWT_REFRESH_SECRET }}" >> $GITHUB_ENV
    echo "SESSION_SECRET=${{ secrets.SESSION_SECRET }}" >> $GITHUB_ENV
    echo "ENCRYPTION_KEY=${{ secrets.ENCRYPTION_KEY }}" >> $GITHUB_ENV
```

### Docker Environment

```dockerfile
# Use environment-specific config
ENV NODE_ENV=production

# Copy environment file
COPY .env.production .env

# Or use build args
ARG NODE_ENV=production
ENV NODE_ENV=$NODE_ENV

# Set secrets via build args
ARG JWT_SECRET
ENV JWT_SECRET=$JWT_SECRET
```

## 🚨 Troubleshooting

### Common Configuration Issues

#### 1. Missing Required Variables

```bash
❌ Error: Environment validation failed:
DATABASE_URL: Required
JWT_SECRET: Required
JWT_REFRESH_SECRET: Required
```

**Solution:** Set all required variables in your `.env` file.

#### 2. Invalid Database URL

```bash
❌ Error: DATABASE_URL must be a valid PostgreSQL connection string
```

**Solution:** Check your `DATABASE_URL` format:
```bash
# Correct format
postgresql://user:password@host:port/database?options

# Common mistakes
# ❌ postgresql://user:password@host:port/database (missing options)
# ❌ postgres://user:password@host:port/database (wrong protocol)
# ❌ http://user:password@host:port/database (wrong protocol)
```

#### 3. Weak JWT Secrets

```bash
❌ Error: JWT_SECRET must be at least 32 characters
```

**Solution:** Generate a strong secret:
```bash
openssl rand -base64 64
```

#### 4. Port Already in Use

```bash
❌ Error: listen EADDRINUSE :::3000
```

**Solution:** Use a different port or stop the process using the port:
```bash
# Check what's using port 3000
lsof -i :3000

# Use a different port
echo "PORT=3001" >> .env
```

#### 5. Database Connection Issues

```bash
❌ Error: Connection to database failed
```

**Solution:** 
1. Check database service is running
2. Verify connection URL
3. Check firewall/network settings
4. Verify credentials

```bash
# Test database connection manually
psql postgresql://user:password@host:port/database -c "SELECT 1;"
```

#### 6. CORS Issues

```bash
❌ Error: CORS policy blocked the request
```

**Solution:** Update `CORS_ORIGINS` to include your domain:
```bash
CORS_ORIGINS=http://localhost:3000,https://yourdomain.com
```

### Debugging Configuration

#### Enable Debug Logging

```bash
# Add to your .env
LOG_LEVEL=debug
LOG_FORMAT=text

# Check config loading
DEBUG=pbf:* npm run dev
```

#### Validate Configuration

```typescript
// Add to your startup script for debugging
console.log('Configuration loaded:', {
  nodeEnv: config.nodeEnv,
  server: { port: config.server.port, host: config.server.host },
  database: { url: config.database.url ? '***SET***' : 'NOT SET' },
  jwt: { secret: config.jwt.secret ? '***SET***' : 'NOT SET' },
  corsOrigins: config.server.corsOrigins
});
```

#### Environment Variable Debugging

```bash
# Check current environment
printenv | grep -E "(NODE_ENV|PORT|DATABASE|JWT|SESSION|ENCRYPTION|REDIS|LOG)"

# Validate environment file
source .env && echo "Environment loaded successfully"

# Check specific variable
echo $DATABASE_URL
```

## 🔒 Security Best Practices

### Secret Management

1. **Never commit secrets** to version control
2. **Use environment-specific** secrets
3. **Rotate secrets regularly**
4. **Use strong, unique** secrets for each environment
5. **Use secrets management** tools in production

### Environment-Specific Security

#### Development
- Use **local services** (PostgreSQL, Redis)
- Enable **verbose logging** for debugging
- Use **development-friendly** secrets

#### Production
- Use **managed database** services
- Enable **SSL/TLS** for all connections
- Use **secrets management** (AWS Secrets Manager, HashiCorp Vault)
- Enable **audit logging**
- Use **strong rate limiting**

### Compliance Considerations

- **GDPR**: Configure data retention and processing
- **SOC2**: Implement proper access controls and logging
- **PCI DSS**: Secure payment-related data if applicable
- **HIPAA**: Secure healthcare-related data if applicable

## 📊 Monitoring Configuration

### Health Check Configuration

```typescript
// Configuration affects health checks
const healthCheckConfig = {
  databaseTimeout: config.database.poolSize * 1000,
  redisTimeout: config.redis?.timeout || 5000,
  enableDetailedChecks: config.nodeEnv !== 'production'
};
```

### Logging Configuration

```typescript
// Log level affects log output
const logConfig = {
  level: config.logging.level,
  format: config.logging.format,
  enableRequestLogging: config.nodeEnv === 'development',
  enableQueryLogging: config.database.logging
};
```

### Rate Limiting Configuration

```typescript
// Configuration affects rate limiting
const rateLimitConfig = {
  windowMs: config.server.rateLimit.windowMs,
  max: config.server.rateLimit.max,
  skipSuccessfulRequests: config.nodeEnv === 'development'
};
```

---

This environment configuration guide ensures consistent, secure, and maintainable configuration across all environments for the 2026 Parts Business Finder application.