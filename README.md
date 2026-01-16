# 2026 Parts Business Finder

A production-grade, scalable Parts Business Finder application built with modern web technologies and best practices.

## 🎯 Overview

The 2026 Parts Business Finder is a comprehensive platform designed to help businesses and individuals find, catalog, and manage industrial parts and business contacts. This application provides a robust API backend with authentication, business directory management, parts cataloging, and advanced search capabilities.

## 🏗️ Architecture

This is a **monorepo** built with:
- **TypeScript** throughout for type safety
- **Turborepo** for efficient builds and caching
- **pnpm** for fast, disk space efficient package management
- **PostgreSQL** with **Prisma** for database management
- **Express.js** for the API server
- **Jest** for testing
- **ESLint + Prettier** for code quality
- **Husky** for git hooks
- **GitHub Actions** for CI/CD

## 🚀 Quick Start

### Prerequisites

- **Node.js** 20.10+ 
- **pnpm** 8.0+
- **Docker** and **Docker Compose**
- **Git**

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-org/2026-parts-business-finder.git
   cd 2026-parts-business-finder
   ```

2. **Install dependencies:**
   ```bash
   make install
   ```

3. **Set up environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start the development environment:**
   ```bash
   make dev-db    # Start Docker services
   make db-migrate # Run database migrations
   make db-seed    # Seed development data
   make dev        # Start all services
   ```

5. **Access the application:**
   - API: http://localhost:3000
   - API Documentation: http://localhost:3000/api/docs
   - Health Check: http://localhost:3000/health

## 📦 Package Structure

```
packages/
├── database/          # Prisma ORM & database layer
│   ├── prisma/       # Schema & migrations
│   └── src/          # Database utilities
├── types/            # Shared TypeScript types
└── config/           # Shared configuration & validation

apps/
└── api/              # Express.js API server
    ├── src/
    │   ├── routes/   # API endpoints
    │   ├── config/   # App-specific config
    │   └── utils/    # Utilities
    └── tests/        # API tests
```

## 🛠️ Development Commands

```bash
# Setup & Installation
make install          # Install all dependencies
make dev             # Start all services in development mode
make dev-api         # Start API service only
make dev-db          # Start Docker services

# Database
make db-migrate      # Run database migrations
make db-seed         # Seed development data
make db-reset        # Drop and recreate database

# Testing
make test            # Run all tests
make test-watch      # Run tests in watch mode
make test-coverage   # Run tests with coverage

# Code Quality
make lint            # Run ESLint checks
make format          # Fix formatting with Prettier
make type-check      # TypeScript type checking
make check          # Run lint + type-check

# Build & Clean
make build           # Build all packages
make clean           # Clean build artifacts
make clean:all       # Clean everything including node_modules

# Utilities
make setup           # Complete setup (install + dev-db + migrate + seed)
```

## 🗄️ Database Schema

The application uses PostgreSQL with the following main entities:

- **Users** - Authentication and user management
- **Organizations** - Business organizations with tiers
- **Businesses** - Directory of business contacts
- **Parts** - Catalog of parts and components
- **ApiKeys** - API access management
- **AuditLogs** - Activity tracking

See [Database Documentation](docs/DATABASE.md) for detailed schema information.

## 🔐 Authentication

The API uses JWT-based authentication with:

- **Access tokens** (15 minutes expiry)
- **Refresh tokens** (7 days expiry)
- **Role-based access control**
- **Organization scoping**

## 📚 API Documentation

The API provides the following main endpoints:

- `GET /` - Welcome and API information
- `GET /health` - Health check
- `GET /health/detailed` - Detailed system status
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User authentication
- `GET /api/v1/businesses` - Business directory
- `GET /api/v1/parts` - Parts catalog
- `GET /api/v1/users` - User management
- `GET /api/v1/organizations` - Organization management

Full API documentation is available at `/api/docs` when the server is running.

## 🧪 Testing

```bash
# Run all tests
make test

# Run tests in watch mode
make test-watch

# Run tests with coverage
make test-coverage

# Test specific package
pnpm --filter @pbf/api test
```

## 🔧 Configuration

Environment variables are managed through:

- **`.env`** - Local development (not committed)
- **`.env.example`** - Template for required variables
- **Configuration validation** - Automatic validation on startup

Key configuration areas:
- Database connections
- JWT secrets
- CORS settings
- Rate limiting
- Logging

See [Environment Documentation](docs/ENVIRONMENT.md) for complete configuration guide.

## 🚀 Deployment

### Docker

```bash
# Build production image
docker build -t pbf-api .

# Run with docker-compose
docker-compose up -d
```

### Environment Setup

1. Set production environment variables
2. Run database migrations: `make db-migrate`
3. Build the application: `make build`
4. Start the API: `pnpm --filter @pbf/api start`

## 🤝 Contributing

Please read our [Contributing Guidelines](CONTRIBUTING.md) for:
- Development workflow
- Code style guidelines
- Commit message conventions
- Testing requirements

### Commit Convention

We use **Conventional Commits**:

```bash
feat(auth): add user registration endpoint
fix(api): resolve authentication timeout issue
docs(readme): update installation instructions
```

## 🔒 Security

- Helmet.js for security headers
- CORS configuration
- Rate limiting
- Input validation
- SQL injection protection via Prisma
- JWT token security
- Environment variable validation

See [Security Documentation](docs/SECURITY.md) for detailed security practices.

## 📈 Performance

- Database connection pooling
- Redis caching (optional)
- API response compression
- Efficient query optimization
- Turborepo caching for fast builds

## 📊 Monitoring & Logging

- Structured logging with Winston
- Health check endpoints
- Audit logging for all actions
- Error tracking and reporting
- Performance monitoring ready

## 🔄 CI/CD Pipeline

GitHub Actions provides:
- Automated testing on pull requests
- Code quality checks (ESLint, TypeScript)
- Security scanning
- Docker image builds
- Coverage reporting
- Dependency vulnerability scans

## 📝 Documentation

- **[Architecture Overview](docs/ARCHITECTURE.md)** - System design and patterns
- **[Development Guide](docs/DEVELOPMENT.md)** - Local development setup
- **[Database Documentation](docs/DATABASE.md)** - Schema and migrations
- **[Environment Guide](docs/ENVIRONMENT.md)** - Configuration reference
- **[API Documentation](docs/API.md)** - Complete API reference
- **[Contributing Guide](CONTRIBUTING.md)** - Development workflow

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- Create an issue for bug reports or feature requests
- Check existing documentation in the `docs/` folder
- Review the [troubleshooting guide](docs/TROUBLESHOOTING.md)

## 🎯 Roadmap

- **Phase 1**: Core API functionality and business logic
- **Phase 2**: Frontend application (React/Next.js)
- **Phase 3**: Advanced search and analytics
- **Phase 4**: Mobile applications
- **Phase 5**: Enterprise features and scaling

---

**Built with ❤️ for the manufacturing and parts industry**