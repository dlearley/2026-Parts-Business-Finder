# Docker Documentation

This document provides comprehensive instructions for building, running, and deploying the 2026-Parts-Business-Finder application using Docker.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Building Images](#building-images)
- [Running with Docker Compose](#running-with-docker-compose)
- [Environment Configuration](#environment-configuration)
- [Health Checks](#health-checks)
- [Troubleshooting](#troubleshooting)
- [Security Best Practices](#security-best-practices)

---

## Prerequisites

Before using Docker with this application, ensure you have:

- Docker Engine 20.10 or later
- Docker Compose v2 or later
- At least 4GB of available RAM
- 5GB of free disk space

### Installation

**Ubuntu/Debian:**
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

**macOS:**
Download and install [Docker Desktop for Mac](https://docs.docker.com/desktop/install/mac-install/)

**Windows:**
Download and install [Docker Desktop for Windows](https://docs.docker.com/desktop/install/windows-install/)

---

## Quick Start

### 1. Clone and Configure

```bash
# Clone the repository
git clone <repository-url>
cd 2026-Parts-Business-Finder

# Copy and edit environment file
cp .env.docker.prod .env.docker.prod.local
# Edit .env.docker.prod.local with your values
```

### 2. Build Images

```bash
# Using the build script
./scripts/build-docker.sh

# Or manually
docker build -t parts-finder-api:latest .
docker build -f Dockerfile.worker -t parts-finder-worker:latest .
```

### 3. Start Services

```bash
docker-compose -f docker-compose.prod.yml up -d
```

### 4. Verify Health

```bash
# Check API health
curl http://localhost:3000/health

# Check service status
docker-compose -f docker-compose.prod.yml ps
```

---

## Building Images

### Using the Build Script (Recommended)

The build script automates image building with proper tagging:

```bash
# Basic build (local only)
./scripts/build-docker.sh

# Build with version
./scripts/build-docker.sh --version 1.0.0

# Build and push to registry
./scripts/build-docker.sh --registry docker.io/myuser --push

# Build specific service only
./scripts/build-docker.sh --api-only
./scripts/build-docker.sh --worker-only

# Build without cache
./scripts/build-docker.sh --no-cache
```

### Manual Build Commands

**API Image:**
```bash
docker build \
  --target production \
  -t parts-finder-api:latest \
  -t parts-finder-api:1.0.0 \
  .
```

**Worker Image:**
```bash
docker build \
  --target production \
  -f Dockerfile.worker \
  -t parts-finder-worker:latest \
  -t parts-finder-worker:1.0.0 \
  .
```

### Build Targets

The Dockerfiles support multiple build targets:

- `base`: System dependencies only
- `dependencies`: Node.js packages
- `build`: Compiled TypeScript
- `production`: Minimal runtime image (default)

**Build base stage only:**
```bash
docker build --target base -t parts-finder-api:base .
```

### Multi-Architecture Builds

For supporting multiple architectures (AMD64, ARM64):

```bash
# Using buildx (requires Docker Buildx)
docker buildx create --use
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t parts-finder-api:multiarch \
  --push \
  .
```

---

## Running with Docker Compose

### Production Stack

The `docker-compose.prod.yml` defines the complete production stack:

```bash
# Start all services
docker-compose -f docker-compose.prod.yml up -d

# Start specific service
docker-compose -f docker-compose.prod.yml up -d api

# View logs
docker-compose -f docker-compose.prod.yml logs -f api
docker-compose -f docker-compose.prod.yml logs -f worker

# Stop services
docker-compose -f docker-compose.prod.yml down

# Stop and remove volumes (warning: deletes data)
docker-compose -f docker-compose.prod.yml down -v
```

### Service Architecture

```
┌─────────────────┐     ┌─────────────────┐
│      API        │────▶│     Redis       │
│   (port 3000)   │     │   (port 6379)   │
└────────┬────────┘     └─────────────────┘
         │                     │
         │                     │
         ▼                     ▼
┌─────────────────┐     ┌─────────────────┐
│   PostgreSQL    │◀────│     Worker      │
│   (port 5432)   │     │                 │
└─────────────────┘     └─────────────────┘
```

### Service Details

| Service | Image | Ports | Resources |
|---------|-------|-------|-----------|
| api | parts-finder-api:latest | 3000 | 512MB RAM, 0.5 CPU |
| worker | parts-finder-worker:latest | - | 256MB RAM, 0.5 CPU |
| postgres | postgres:16-alpine | 5432 | 1GB RAM, 1.0 CPU |
| redis | redis:7-alpine | 6379 | 512MB RAM, 0.5 CPU |

### Scaling Services

```bash
# Scale worker service
docker-compose -f docker-compose.prod.yml up -d --scale worker=3

# Scale API (requires load balancer)
docker-compose -f docker-compose.prod.yml up -d --scale api=3
```

---

## Environment Configuration

### Environment Files

1. **`.env.docker.prod`**: Template file (don't edit)
2. **`.env.docker.prod.local`**: Your custom configuration (gitignored)

### Required Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | production |
| `PORT` | API port | 3000 |
| `DATABASE_URL` | PostgreSQL connection | - |
| `REDIS_URL` | Redis connection | - |
| `API_KEY_SECRET` | API key encryption | - |
| `JWT_SECRET` | JWT signing secret | - |

### Generating Secrets

```bash
# Generate API_KEY_SECRET
openssl rand -base64 32

# Generate JWT_SECRET
openssl rand -base64 32
```

### Using Docker Secrets (Recommended for Production)

Instead of environment variables, use Docker secrets:

```yaml
# In docker-compose.prod.yml
services:
  api:
    secrets:
      - api_key_secret
      - jwt_secret

secrets:
  api_key_secret:
    file: ./secrets/api_key_secret.txt
  jwt_secret:
    file: ./secrets/jwt_secret.txt
```

Access secrets in the application via `/run/secrets/<secret-name>`.

---

## Health Checks

### API Health Check

The API service includes a built-in health check:

```bash
# Test health endpoint
curl http://localhost:3000/health

# Expected response
{"status":"ok","timestamp":"2024-01-01T00:00:00.000Z"}
```

### Container Health Checks

```bash
# View health status
docker-compose -f docker-compose.prod.yml ps

# Check specific container health
docker inspect parts-finder-api | jq '.[0].State.Health'
```

### Health Check Intervals

| Service | Interval | Timeout | Retries | Start Period |
|---------|----------|---------|---------|--------------|
| api | 30s | 5s | 3 | 40s |
| worker | 60s | 10s | 3 | 30s |
| postgres | 10s | 5s | 5 | 30s |
| redis | 10s | 5s | 5 | 10s |

---

## Troubleshooting

### Container Won't Start

```bash
# View logs
docker-compose -f docker-compose.prod.yml logs api

# Check if dependencies are ready
docker-compose -f docker-compose.prod.yml logs postgres
docker-compose -f docker-compose.prod.yml logs redis
```

### Database Connection Issues

```bash
# Test database connectivity from API container
docker-compose -f docker-compose.prod.yml exec api sh
psql $DATABASE_URL -c "SELECT 1"
```

### Image Build Failures

```bash
# Clean build cache
docker builder prune -a

# Build with verbose output
docker build --progress=plain -t parts-finder-api:test .
```

### High Memory Usage

```bash
# Check container resource usage
docker stats

# Adjust memory limits in docker-compose.prod.yml
```

### Volume Issues

```bash
# List volumes
docker volume ls

# Inspect volume
docker volume inspect parts-finder-postgres-data

# Remove volume (warning: deletes data)
docker volume rm parts-finder-postgres-data
```

---

## Security Best Practices

### 1. Use Non-Root User

All containers run as non-root user `appuser` (UID 1000):

```bash
# Verify non-root user
docker run parts-finder-api:latest whoami
# Output: appuser
```

### 2. Minimal Base Images

Using `node:20-slim` for smaller attack surface:

```bash
# Check image size
docker images parts-finder-api:latest
# Target: < 300MB
```

### 3. Scan for Vulnerabilities

```bash
# Using Docker Scout
docker scout cves parts-finder-api:latest

# Using Trivy
trivy image parts-finder-api:latest
```

### 4. Secrets Management

- ✅ Use environment files outside of version control
- ✅ Use Docker secrets for production
- ❌ Never hardcode secrets in Dockerfile
- ❌ Never commit `.env.docker.prod.local`

### 5. Network Isolation

Services communicate via custom bridge network `parts-finder-network`:

```bash
# View network configuration
docker network inspect parts-finder-parts-finder-network
```

### 6. Read-Only Filesystem (Advanced)

For enhanced security, run containers with read-only filesystem:

```bash
docker run --read-only --tmpfs /tmp --tmpfs /app/logs parts-finder-api:latest
```

---

## Performance Optimization

### Build Optimization

The Dockerfiles use several optimization techniques:

1. **Multi-stage builds**: Reduces final image size by 60%+
2. **Layer caching**: Dependencies cached separately
3. **.dockerignore**: Excludes unnecessary files
4. **npm ci**: Reproducible installs

### Runtime Optimization

1. **Production dependencies only**: `--prod` flag
2. **Environment variables**: Optimize for production
3. **Resource limits**: Prevent resource exhaustion

### Startup Performance

Target startup times:
- API: < 10 seconds
- Worker: < 8 seconds
- PostgreSQL: < 5 seconds
- Redis: < 2 seconds

---

## Advanced Usage

### Custom Entrypoint Commands

```bash
# Run migrations only
docker run parts-finder-api:latest /app/docker-entrypoint.sh migrate

# Access container shell
docker run -it parts-finder-api:latest /app/docker-entrypoint.sh shell

# Run custom Node.js command
docker run parts-finder-api:latest node dist/scripts/custom.js
```

### Database Initialization

The entrypoint script automatically:
1. Waits for PostgreSQL to be ready
2. Runs migrations using Prisma
3. Generates Prisma client

### Manual Database Access

```bash
# Connect to PostgreSQL
docker-compose -f docker-compose.prod.yml exec postgres psql -U partsfinder -d parts_finder

# Connect to Redis
docker-compose -f docker-compose.prod.yml exec redis redis-cli
```

### Log Management

Logs are configured with rotation:

```yaml
logging:
  driver: "json-file"
  options:
    max-size: "50m"
    max-file: "5"
```

---

## CI/CD Integration

Example GitHub Actions workflow for building Docker images:

```yaml
name: Build and Push Docker Images

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v2
      
      - name: Log in to Docker Hub
        uses: docker/login-action@v2
        with:
          username: ${{ secrets.DOCKER_USERNAME }}
          password: ${{ secrets.DOCKER_PASSWORD }}
      
      - name: Build and push
        run: |
          VERSION=${{ github.sha }}
          ./scripts/build-docker.sh --version $VERSION --push
```

---

## Maintenance

### Updating Images

```bash
# Rebuild with latest changes
docker-compose -f docker-compose.prod.yml build --no-cache
docker-compose -f docker-compose.prod.yml up -d

# Rolling update (zero downtime)
docker-compose -f docker-compose.prod.yml up -d --no-deps api
```

### Backup Database

```bash
# Backup PostgreSQL
docker-compose -f docker-compose.prod.yml exec postgres pg_dump -U partsfinder parts_finder > backup.sql

# Restore from backup
docker-compose -f docker-compose.prod.yml exec -T postgres psql -U partsfinder parts_finder < backup.sql
```

### Monitoring

```bash
# Container stats
docker stats

# Resource usage
docker-compose -f docker-compose.prod.yml top

# Log aggregation
docker-compose -f docker-compose.prod.yml logs --tail=100 -f
```

---

## Support

For issues or questions:
1. Check the [troubleshooting section](#troubleshooting)
2. Review container logs: `docker-compose logs`
3. Check Docker version compatibility
4. Verify environment configuration

---

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Reference](https://docs.docker.com/compose/)
- [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)
- [PostgreSQL Docker Images](https://hub.docker.com/_/postgres)
- [Redis Docker Images](https://hub.docker.com/_/redis)
