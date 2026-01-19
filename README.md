# Parts Business Finder API Gateway

Production-grade API Gateway with comprehensive rate limiting, request/response validation, API versioning, quota management, and API key management.

## Features

- ✅ **API Gateway Architecture**: Fastify-based high-performance gateway
- ✅ **API Key Management**: Secure key generation, validation, rotation, and revocation
- ✅ **Rate Limiting**: Token bucket algorithm with Redis-backed distributed limiting
- ✅ **Quota Management**: Monthly request quotas with real-time tracking
- ✅ **Authentication**: API key and JWT-based authentication
- ✅ **Authorization**: Scope-based permission model
- ✅ **API Versioning**: URL path-based versioning (v1, v2)
- ✅ **Request/Response Validation**: JSON schema validation
- ✅ **Monitoring**: Prometheus metrics and Grafana dashboards
- ✅ **API Documentation**: OpenAPI 3.0 specification with Swagger UI
- ✅ **Access Logging**: Comprehensive request/response logging
- ✅ **Error Handling**: Standardized error response format

## Architecture

```
┌────────────────┐
│    Clients     │
└────────┬───────┘
         │
         ▼
┌─────────────────────────────────────────────────────────┐
│              API Gateway (Fastify)                      │
│  ┌────────────┐  ┌───────────┐  ┌──────────────────┐  │
│  │  Auth      │  │  Rate     │  │  Request/Response│  │
│  │  Plugin    │→ │  Limiter  │→ │  Validation      │  │
│  └────────────┘  └───────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────┘
         │                │                 │
         ▼                ▼                 ▼
   ┌──────────┐    ┌──────────┐     ┌──────────┐
   │PostgreSQL│    │  Redis   │     │Prometheus│
   └──────────┘    └──────────┘     └──────────┘
```

## Quick Start

### Prerequisites

- Node.js >= 20.0.0
- PostgreSQL 16+
- Redis 7+
- Docker & Docker Compose (optional)

### Installation

```bash
# Clone repository
git clone <repository-url>
cd parts-business-finder-api-gateway

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your configuration
nano .env
```

### Using Docker Compose (Recommended)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f api-gateway

# Stop services
docker-compose down
```

### Manual Setup

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Run database migrations
npm run migrate

# Start development server
npm run dev

# Or start production server
npm start
```

## API Documentation

Once the server is running, visit:

- **Swagger UI**: http://localhost:3000/docs
- **OpenAPI JSON**: http://localhost:3000/api/openapi.json
- **OpenAPI YAML**: http://localhost:3000/api/openapi.yaml

## API Key Management

### Generate an API Key (CLI)

```bash
npm run generate-api-key
```

Follow the interactive prompts to create a new API key.

### API Key Format

```
pbf_<environment>_<random>

Examples:
- pbf_live_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6
- pbf_test_x9y8z7w6v5u4t3s2r1q0p9o8n7m6l5k4
```

### Using API Keys

Include the API key in requests using the `X-API-Key` header:

```bash
curl -H "X-API-Key: pbf_live_xxx" http://localhost:3000/api/v1/search?q=parts
```

Or use Bearer token format:

```bash
curl -H "Authorization: Bearer pbf_live_xxx" http://localhost:3000/api/v1/search?q=parts
```

## API Tiers & Rate Limits

### Free Tier
- **Rate Limit**: 100 requests/minute
- **Monthly Quota**: 10,000 requests
- **Access**: Basic endpoints

### Pro Tier
- **Rate Limit**: 1,000 requests/minute
- **Monthly Quota**: 1,000,000 requests
- **Access**: All endpoints

### Enterprise Tier
- **Rate Limit**: 10,000 requests/minute (customizable)
- **Monthly Quota**: Unlimited
- **Access**: All features + dedicated support

### Endpoint-Specific Limits

| Endpoint | Rate Limit |
|----------|------------|
| `/api/v1/search` | 100 req/min |
| `/api/v1/import` | 10 req/min |
| `/api/v1/export` | 50 req/min |
| `/api/v1/query` | 1,000 req/min |

## Rate Limit Headers

Every API response includes rate limit information:

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 995
X-RateLimit-Reset: 2024-01-19T12:00:00.000Z
X-Quota-Limit: 1000000
X-Quota-Used: 12345
X-Quota-Remaining: 987655
X-Quota-Reset: 2024-02-01T00:00:00.000Z
```

## Error Responses

All errors follow a standardized format:

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded: 1000 requests per minute",
    "status": 429,
    "request_id": "req_abc123def456",
    "details": {
      "limit": 1000,
      "window": "1m",
      "retry_after": 45
    }
  }
}
```

### Error Codes

- `UNAUTHORIZED` (401): Authentication required
- `FORBIDDEN` (403): Insufficient permissions
- `NOT_FOUND` (404): Resource not found
- `VALIDATION_ERROR` (400): Invalid request data
- `RATE_LIMIT_EXCEEDED` (429): Rate limit exceeded
- `QUOTA_EXCEEDED` (429): Monthly quota exceeded
- `INTERNAL_ERROR` (500): Internal server error

## API Versioning

The API uses URL path versioning:

- `/api/v1/` - Version 1 (stable)
- `/api/v2/` - Version 2 (latest)

### Deprecation Policy

- **Grace Period**: 6 months
- **Deprecation Headers**: `Deprecation: true`, `Sunset: 2024-12-31`
- **Migration Guides**: Provided in documentation

## Monitoring & Metrics

### Prometheus Metrics

Access metrics at: http://localhost:3000/metrics

Key metrics:
- `http_requests_total` - Total HTTP requests
- `http_request_duration_seconds` - Request duration histogram
- Standard Node.js metrics (memory, CPU, etc.)

### Grafana Dashboard

Access dashboard at: http://localhost:3001 (admin/admin)

Includes:
- Request rate and latency
- Error rates
- Rate limit hits
- Quota usage
- System resources

## Database Schema

### Tables

- `api_keys` - API key storage (hashed)
- `api_key_usage` - Usage tracking by period
- `api_request_logs` - Comprehensive request logs
- `jwt_tokens` - JWT token management
- `users` - User management
- `api_endpoints` - Endpoint configuration
- `rate_limit_violations` - Rate limit abuse tracking
- `quota_notifications` - Quota alert tracking

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Development

```bash
# Start development server with auto-reload
npm run dev

# Lint code
npm run lint

# Fix linting issues
npm run lint:fix

# Generate OpenAPI spec
npm run generate-docs
```

## Security Best Practices

1. **API Key Storage**:
   - Keys are hashed using Argon2 before storage
   - SHA-256 index for fast lookups
   - Never log plaintext keys

2. **Key Rotation**:
   - Rotate keys annually
   - 30-day grace period for old keys
   - Automated expiration warnings

3. **Rate Limiting**:
   - Distributed rate limiting with Redis
   - Per-key, per-IP, and per-endpoint limits
   - Graceful degradation if Redis unavailable

4. **Request Validation**:
   - JSON schema validation
   - Content-type enforcement
   - Payload size limits

5. **Access Logging**:
   - All requests logged with context
   - 30-day hot storage
   - 1-year archive

## Environment Variables

See `.env.example` for all available configuration options.

Key variables:
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_HOST` - Redis host
- `JWT_SECRET` - JWT signing secret (change in production!)
- `RATE_LIMIT_ENABLED` - Enable/disable rate limiting
- `ENABLE_API_DOCS` - Enable/disable API documentation

## Production Deployment

### Prerequisites

1. Set up PostgreSQL database
2. Set up Redis cluster
3. Configure environment variables
4. Set up monitoring (Prometheus/Grafana)

### Deployment Steps

```bash
# Build Docker image
docker build -t pbf-api-gateway:latest .

# Run migrations
npm run migrate

# Start server
docker-compose up -d api-gateway
```

### Health Checks

- **Liveness**: `GET /healthz`
- **Readiness**: `GET /readyz`

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
docker-compose ps postgres

# Check connection
psql $DATABASE_URL
```

### Redis Connection Issues

```bash
# Check Redis is running
docker-compose ps redis

# Test connection
redis-cli -h localhost ping
```

### Rate Limiting Not Working

1. Verify Redis is connected
2. Check `RATE_LIMIT_ENABLED=true` in .env
3. Review logs for errors

## Support

For issues and questions:
- Email: api@partsbusinessfinder.com
- Documentation: http://localhost:3000/docs
- GitHub Issues: [repository-url]/issues

## License

MIT
