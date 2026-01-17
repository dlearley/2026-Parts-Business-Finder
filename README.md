# 2026 Parts Business Finder

A modern, containerized Node.js/TypeScript application for finding and managing automotive parts businesses.

## Features

- 🚀 **High-Performance API**: Built with Express.js and TypeScript
- 📦 **Containerized**: Optimized Docker images for easy deployment
- 🔄 **Background Workers**: BullMQ-based job processing
- 💾 **PostgreSQL Database**: Reliable data storage with Prisma ORM
- ⚡ **Redis Cache**: Fast in-memory caching
- 🔒 **Security**: JWT authentication, rate limiting, helmet
- 📊 **Observability**: Structured logging with Winston
- 🏥 **Health Checks**: Built-in health monitoring

## Quick Start

### Using Docker (Recommended)

```bash
# Clone the repository
git clone <repository-url>
cd 2026-Parts-Business-Finder

# Build and start services
./scripts/build-docker.sh
docker-compose -f docker-compose.prod.yml up -d

# Check health
curl http://localhost:3000/health
```

### Local Development

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your configuration

# Run database migrations
npm run prisma:migrate

# Start development server
npm run dev

# Start worker (in another terminal)
npm run start:worker
```

## Documentation

- [Docker Documentation](./DOCKER.md) - Complete Docker guide
- [API Documentation](./docs/API.md) - API endpoints (coming soon)
- [Deployment Guide](./docs/DEPLOYMENT.md) - Deployment instructions (coming soon)

## Project Structure

```
.
├── src/
│   ├── config/          # Configuration files
│   ├── middleware/      # Express middleware
│   ├── routes/          # API routes
│   ├── worker/          # Background worker
│   └── index.ts         # API entry point
├── prisma/              # Database schema
├── scripts/             # Build and utility scripts
├── Dockerfile           # API service Docker image
├── Dockerfile.worker    # Worker service Docker image
├── docker-compose.prod.yml  # Production compose config
└── docker-entrypoint.sh  # Container entrypoint script
```

## Available Scripts

```bash
# Development
npm run dev              # Start API in development mode
npm run start            # Start API in production mode
npm run start:worker     # Start worker process

# Building
npm run build            # Build TypeScript to JavaScript
npm run clean            # Clean build artifacts

# Database
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Run migrations
npm run prisma:studio    # Open Prisma Studio

# Docker
npm run docker:build     # Build all Docker images
npm run docker:up        # Start Docker Compose stack
npm run docker:down      # Stop Docker Compose stack
npm run docker:logs      # View Docker logs

# Testing
npm run test             # Run tests
npm run test:coverage    # Run tests with coverage

# Code Quality
npm run lint             # Run ESLint
npm run lint:fix         # Fix linting issues
npm run format           # Format code with Prettier
```

## Environment Variables

See [`.env.example`](./.env.example) for a complete list of environment variables.

Required variables:
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `API_KEY_SECRET` - Secret for API key encryption
- `JWT_SECRET` - Secret for JWT signing

## Docker Images

### API Service

```bash
docker build -t parts-finder-api:latest .
```

### Worker Service

```bash
docker build -f Dockerfile.worker -t parts-finder-worker:latest .
```

### Using Build Script

```bash
./scripts/build-docker.sh --version 1.0.0
./scripts/build-docker.sh --push
```

## Health Check

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "uptime": 123.456,
  "environment": "production",
  "version": "1.0.0"
}
```

## Tech Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript 5+
- **Framework**: Express.js
- **Database**: PostgreSQL 16
- **Cache**: Redis 7
- **ORM**: Prisma
- **Job Queue**: BullMQ
- **Logging**: Winston
- **Container**: Docker
- **Process Manager**: dumb-init

## Development Prerequisites

- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- Docker & Docker Compose

## License

MIT

## Support

For support and questions, please open an issue in the repository.
