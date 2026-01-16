# Development Guide

This guide will help you set up a complete local development environment for the 2026 Parts Business Finder application.

## 📋 Prerequisites

### Required Software

1. **Node.js 20.10+**
   ```bash
   # Check your version
   node --version  # Should be 20.10.0 or higher
   
   # Install via nvm (recommended)
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
   nvm install 20.10
   nvm use 20.10
   ```

2. **pnpm 8.0+**
   ```bash
   npm install -g pnpm@8.0.0
   pnpm --version  # Verify installation
   ```

3. **Docker & Docker Compose**
   ```bash
   # Docker (macOS)
   brew install --cask docker
   
   # Docker (Ubuntu)
   curl -fsSL https://get.docker.com -o get-docker.sh
   sh get-docker.sh
   sudo usermod -aG docker $USER
   
   # Verify installation
   docker --version
   docker-compose --version
   ```

4. **Git**
   ```bash
   # Configure git (if not already done)
   git config --global user.name "Your Name"
   git config --global user.email "your.email@example.com"
   ```

### Optional but Recommended

- **VS Code** with extensions:
  - TypeScript and JavaScript Language Features
  - Prettier - Code formatter
  - ESLint
  - Prisma
  - Thunder Client (API testing)
  - GitLens

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/2026-parts-business-finder.git
cd 2026-parts-business-finder
```

### 2. Install Dependencies

```bash
# Install all dependencies
make install

# Or manually
pnpm install
```

### 3. Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit environment variables
# For local development, the defaults in .env.example should work
```

### 4. Start Development Environment

```bash
# Start all services (recommended for first-time setup)
make setup

# This will:
# - Install dependencies
# - Start Docker services (PostgreSQL, Redis)
# - Run database migrations
# - Seed development data
```

### 5. Verify Setup

```bash
# Start the API server
make dev

# In another terminal, test the endpoints
curl http://localhost:3000/health
curl http://localhost:3000/
curl http://localhost:3000/api/docs
```

## 🛠️ Development Commands

### Available Make Commands

```bash
# Setup & Installation
make install          # Install all dependencies
make setup            # Complete setup (install + dev-db + migrate + seed)
make dev              # Start all services in development mode
make dev-api          # Start API service only
make dev-db          # Start Docker services only

# Database Management
make db-migrate      # Run database migrations
make db-seed         # Seed development data
make db-reset        # Drop and recreate database
make db-studio       # Open Prisma Studio (database GUI)

# Code Quality
make lint            # Run ESLint checks
make lint-fix        # Fix ESLint issues
make format          # Fix code formatting with Prettier
make format-check    # Check formatting without fixing
make type-check      # TypeScript type checking
make check          # Run lint + type-check

# Testing
make test            # Run all tests
make test-watch      # Run tests in watch mode
make test-coverage   # Run tests with coverage

# Build & Clean
make build           # Build all packages
make clean           # Clean build artifacts
make clean:all       # Clean everything including node_modules
```

### Manual pnpm Commands

```bash
# Install dependencies for all packages
pnpm install

# Run commands for specific packages
pnpm --filter @pbf/api dev
pnpm --filter @pbf/database db:migrate
pnpm --filter @pbf/types build

# Build all packages
pnpm build

# Run tests across all packages
pnpm test

# Lint all packages
pnpm lint

# Type check all packages
pnpm type-check
```

## 🗄️ Database Development

### Database Services

The development environment includes:

- **PostgreSQL 15** - Main database (port 5432)
- **Redis 7** - Cache layer (port 6379) - optional

### Database Commands

```bash
# Start Docker database services
make dev-db

# Run migrations
make db-migrate

# Seed with sample data
make db-seed

# Reset database (drops all data)
make db-reset

# Open Prisma Studio (database GUI)
pnpm --filter @pbf/database db:studio
```

### Database Schema Management

```bash
# Create a new migration
cd packages/database
npx prisma migrate dev --name your_migration_name

# Reset database to latest migration
npx prisma migrate reset

# Deploy migrations (production)
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# View database in browser
npx prisma studio
```

### Database Connection

The application uses these default connection strings:

```bash
# Development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pbf_dev?schema=public

# Test
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pbf_test?schema=public
```

## 🔧 Development Workflow

### Starting Development

```bash
# 1. Start database services
make dev-db

# 2. Run migrations
make db-migrate

# 3. Seed data (optional)
make db-seed

# 4. Start development server
make dev
```

### Making Changes

1. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Follow the coding guidelines
   - Write tests for new functionality
   - Update documentation as needed

3. **Test your changes:**
   ```bash
   make check    # lint + type-check
   make test     # run tests
   make dev      # test locally
   ```

4. **Commit your changes:**
   ```bash
   git add .
   git commit -m "feat(auth): add user registration endpoint"
   ```

### Hot Reloading

The development environment supports hot reloading:

- **API Server** - Auto-restarts on code changes
- **TypeScript** - Compiles on-the-fly
- **Database** - Auto-applies migrations on startup

## 🧪 Testing

### Test Structure

```
packages/
├── database/
│   └── tests/           # Database tests
├── types/
│   └── tests/          # Type tests
├── config/
│   └── tests/          # Configuration tests
└── apps/
    └── api/
        └── tests/      # API tests
```

### Running Tests

```bash
# Run all tests
make test

# Run tests in watch mode
make test-watch

# Run tests with coverage
make test-coverage

# Run tests for specific package
pnpm --filter @pbf/api test

# Run tests for changed files only
pnpm test --findRelatedTests src/changed-file.ts
```

### Writing Tests

1. **Unit Tests:**
   ```typescript
   // packages/database/tests/user.service.test.ts
   import { UserService } from '../src/user.service';
   
   describe('UserService', () => {
     it('should create user with valid data', async () => {
       const userData = { email: 'test@example.com', password: 'password123' };
       const user = await UserService.create(userData);
       expect(user.email).toBe(userData.email);
     });
   });
   ```

2. **Integration Tests:**
   ```typescript
   // apps/api/tests/auth.test.ts
   import request from 'supertest';
   import app from '../src/app';
   
   describe('Auth API', () => {
     it('should register a new user', async () => {
       const userData = {
         email: 'test@example.com',
         password: 'password123',
         firstName: 'Test',
         lastName: 'User'
       };
       
       const response = await request(app)
         .post('/api/auth/register')
         .send(userData)
         .expect(201);
         
       expect(response.body.success).toBe(true);
     });
   });
   ```

## 🐛 Debugging

### VS Code Debugging

1. **Create launch configuration:**
   ```json
   // .vscode/launch.json
   {
     "version": "0.2.0",
     "configurations": [
       {
         "type": "node",
         "request": "launch",
         "name": "Debug API",
         "program": "${workspaceFolder}/apps/api/src/index.ts",
         "runtimeExecutable": "node",
         "runtimeArgs": ["-r", "ts-node/register"],
         "cwd": "${workspaceFolder}",
         "env": {
           "NODE_ENV": "development"
         }
       }
     ]
   }
   ```

2. **Set breakpoints** in your TypeScript code

3. **Start debugging** with F5

### Database Debugging

```bash
# Connect to PostgreSQL directly
psql postgresql://postgres:postgres@localhost:5432/pbf_dev

# View tables
\dt

# View specific table schema
\d users

# View recent migrations
SELECT * FROM _prisma_migrations ORDER BY created_at DESC;
```

### API Testing

Use the built-in API documentation at `http://localhost:3000/api/docs` or tools like:

- **Thunder Client** (VS Code extension)
- **Postman**
- **curl**

Example API test:
```bash
# Health check
curl http://localhost:3000/health

# User registration
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User"
  }'
```

## 📚 Working with Packages

### Package Dependencies

```bash
# Add dependency to specific package
pnpm --filter @pbf/api add express-validator

# Add dev dependency
pnpm --filter @pbf/database add -D @types/jest

# Add dependency to all packages
pnpm add -w lodash
```

### Building Packages

```bash
# Build all packages
pnpm build

# Build specific package
pnpm --filter @pbf/database build

# Clean build artifacts
make clean
```

### Type Checking

```bash
# Type check all packages
pnpm type-check

# Type check specific package
pnpm --filter @pbf/api type-check
```

## 🔍 Code Quality

### Pre-commit Hooks

The following checks run automatically before each commit:

1. **Prettier** - Code formatting
2. **ESLint** - Code quality
3. **TypeScript** - Type checking
4. **Jest** - Tests for changed files

### Manual Quality Checks

```bash
# Run all quality checks
make check

# Individual checks
make lint
make format-check
make type-check
```

### Fixing Issues

```bash
# Auto-fix linting issues
make lint-fix

# Auto-fix formatting
make format
```

## 🚨 Troubleshooting

### Common Issues

#### 1. Docker Services Not Starting

```bash
# Check if Docker is running
docker ps

# Restart Docker services
docker-compose down
docker-compose up -d

# Check logs
docker-compose logs postgres
docker-compose logs redis
```

#### 2. Database Connection Issues

```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# Check connection
psql postgresql://postgres:postgres@localhost:5432/pbf_dev -c "SELECT 1;"

# Reset database
make db-reset
```

#### 3. Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill process (replace PID with actual process ID)
kill -9 PID

# Or use different port
echo "PORT=3001" >> .env
```

#### 4. Dependency Issues

```bash
# Clean install
make clean:all
make install

# Clear pnpm cache
pnpm store prune

# Remove node_modules and reinstall
rm -rf node_modules **/node_modules
pnpm install
```

#### 5. TypeScript Errors

```bash
# Regenerate Prisma client
pnpm --filter @pbf/database db:generate

# Type check
pnpm type-check
```

#### 6. Migration Issues

```bash
# Reset migrations
cd packages/database
npx prisma migrate reset
npx prisma generate
```

### Getting Help

1. **Check logs** for detailed error messages
2. **Review documentation** in the `docs/` folder
3. **Search existing issues** on GitHub
4. **Create a new issue** with:
   - Environment details
   - Steps to reproduce
   - Expected vs actual behavior
   - Error messages/logs

### Performance Issues

```bash
# Profile API performance
time curl http://localhost:3000/health

# Check memory usage
ps aux | grep node

# Monitor database queries
# Set LOG_LEVEL=debug in .env
```

## 📖 Additional Resources

- **[Architecture Overview](ARCHITECTURE.md)** - System design
- **[Database Documentation](DATABASE.md)** - Schema details
- **[Environment Guide](ENVIRONMENT.md)** - Configuration
- **[Contributing Guidelines](../CONTRIBUTING.md)** - Development workflow

---

**Happy coding!** 🚀