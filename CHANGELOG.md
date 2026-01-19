# Changelog

All notable changes to the Parts Business Finder API Gateway will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-01-19

### Added

#### API Gateway Core
- Fastify-based API Gateway with high performance and low overhead
- TLS/SSL support via reverse proxy (nginx, Traefik, etc.)
- CORS configuration with customizable origins
- Request/response compression (gzip, deflate)
- Health check endpoints (`/healthz`, `/readyz`)
- Graceful shutdown handling (SIGINT, SIGTERM)

#### Authentication & Authorization
- API key authentication with secure storage (Argon2 + SHA-256)
- JWT token authentication and validation
- Scope-based authorization system
- Support for multiple authentication methods (X-API-Key header, Bearer token)
- Token revocation mechanism
- Automatic key expiration handling

#### API Key Management
- Secure API key generation (cryptographically strong random)
- API key format: `pbf_{environment}_{random}`
- API key rotation with configurable grace period
- API key revocation with audit trail
- API key scopes and permissions
- Support for live and test environments
- Self-service API key management endpoints

#### Rate Limiting
- Token bucket algorithm implementation
- Redis-based distributed rate limiting
- Per-API-key rate limits
- Per-IP rate limits for unauthenticated requests
- Endpoint-specific rate limit overrides
- Rate limit headers in all responses (X-RateLimit-*)
- Graceful degradation when Redis unavailable
- Rate limit violation tracking and logging

#### Quota Management
- Monthly quota allocation per API key
- Real-time quota tracking with Redis
- Quota headers in responses (X-Quota-*)
- Quota threshold notifications (80%, 100%)
- Automatic quota reset on period boundaries
- Per-tier quota limits (free, pro, enterprise)

#### API Versioning
- URL path-based versioning (`/api/v1/`, `/api/v2/`)
- Version 1: Stable API with basic search, query, import, export
- Version 2: Enhanced API with improved pagination and metadata
- Backward compatibility support
- Deprecation policy and sunset dates

#### Request/Response Validation
- JSON schema validation for all endpoints
- Content-type validation
- Request body size limits
- Query parameter validation
- Standardized error response format
- Validation error details in responses

#### Monitoring & Observability
- Prometheus metrics endpoint (`/metrics`)
- Request count, duration, and status code tracking
- Histogram-based latency tracking (p50, p95, p99)
- Default Node.js metrics (memory, CPU, etc.)
- Grafana dashboard provisioning
- Comprehensive access logging to database
- Request ID tracking for debugging

#### API Documentation
- OpenAPI 3.0 specification
- Auto-generated from route schemas
- Swagger UI at `/docs`
- OpenAPI spec available at `/api/openapi.json` and `/api/openapi.yaml`
- Interactive API explorer
- Request/response examples for all endpoints

#### Database Schema
- PostgreSQL schema for API keys, usage, and logs
- Comprehensive indexing for performance
- Foreign key constraints and data integrity
- API request logging with full context
- JWT token management
- Rate limit violation tracking
- Quota notification tracking

#### CLI Tools
- API key generation script (`npm run generate-api-key`)
- Database migration script (`npm run migrate`)
- OpenAPI spec generation script (`npm run generate-docs`)

#### Docker Support
- Dockerfile for containerized deployment
- Docker Compose setup with all dependencies
- PostgreSQL, Redis, Prometheus, and Grafana containers
- Volume persistence for data
- Health checks for all services

#### Testing
- Jest test framework with ES module support
- API key service tests
- Rate limiting tests
- In-memory database and Redis for testing
- Test coverage reporting

#### Documentation
- Comprehensive README with quick start guide
- Operational runbook with troubleshooting
- API developer guide with code examples
- Architecture documentation
- Security best practices
- Environment variable reference

### API Endpoints

#### System
- `GET /healthz` - Liveness probe
- `GET /readyz` - Readiness probe with dependency checks
- `GET /metrics` - Prometheus metrics

#### API Key Management
- `POST /api-keys` - Create new API key
- `GET /api-keys` - List API keys (with filters)
- `DELETE /api-keys/:keyId` - Revoke API key
- `POST /api-keys/:keyId/rotate` - Rotate API key
- `GET /api-keys/:keyId/usage` - Get usage statistics

#### Search API v1
- `GET /api/v1/search` - Search parts businesses
- `GET /api/v1/query` - Quick query endpoint
- `POST /api/v1/import` - Import parts data
- `GET /api/v1/export` - Export parts data

#### Search API v2
- `GET /api/v2/search` - Enhanced search with cursor pagination

### Security
- API keys hashed with Argon2 before storage
- SHA-256 index for fast API key lookups
- JWT tokens stored with revocation support
- No plaintext secrets in logs
- Rate limiting to prevent abuse
- IP-based fallback rate limiting
- Request validation to prevent injection attacks

### Performance
- Connection pooling for database
- Redis-backed rate limiting for speed
- Response compression
- Efficient database indexes
- Request ID generation with nanoid

### Tier Limits

#### Free Tier
- 100 requests/minute
- 10,000 requests/month

#### Pro Tier
- 1,000 requests/minute
- 1,000,000 requests/month

#### Enterprise Tier
- 10,000 requests/minute (customizable)
- Unlimited requests/month

### Endpoint-Specific Limits
- `/api/v1/search`: 100 req/min
- `/api/v1/import`: 10 req/min
- `/api/v1/export`: 50 req/min
- `/api/v1/query`: 1,000 req/min

## [Unreleased]

### Planned Features
- SDK generation for JavaScript, Python, Go
- GraphQL API support
- WebSocket support for real-time updates
- Advanced analytics dashboard
- Custom domain support
- IP whitelist/blacklist enforcement
- Geo-based routing and rate limiting
- API key scoping by endpoint
- Webhook support for quota notifications
- Multi-region deployment support
- Circuit breaker pattern for backend services
- Request/response caching layer
- API versioning via headers
- Blue-green deployment automation
