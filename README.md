# Parts Business Finder

A comprehensive full-stack platform for managing parts inventory and business directories with enterprise-grade authentication and security.

## 🏗️ Architecture

**Monorepo Structure:**
```
parts-business-finder/
├── apps/
│   └── api/                 # Express.js API with TypeScript
├── packages/
│   └── database/           # Prisma schema and database layer
└── shared configurations
```

**Technology Stack:**
- Backend: Node.js 20+, Express.js, TypeScript
- Database: PostgreSQL with Prisma ORM
- Authentication: JWT (access + refresh tokens), API Keys
- Security: bcrypt (passwords), rate limiting, security headers
- Testing: Jest
- Documentation: TypeDoc

## 🚀 Quick Start

### Prerequisites

- Node.js 20.0.0 or higher
- npm 10.0.0 or higher
- PostgreSQL 14 or higher
- Git

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd parts-business-finder
```

2. Install dependencies:
```bash
npm run postinstall
```

3. Set up environment variables:
```bash
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env with your configuration
```

4. Set up database:
```bash
# Create PostgreSQL database
createdb parts_business_finder

# Run Prisma migrations
npm run db:migrate

# Generate Prisma client
npm run db:generate
```

5. Start the development server:
```bash
# Start the API server
npm run dev

# Or directly from API directory
cd apps/api && npm run dev
```

The API server will start on `http://localhost:3000`

## 🔐 Authentication & Security

### JWT Authentication

The system uses a secure JWT authentication system with:
- **Access tokens**: Short-lived (15 minutes in production, 60 minutes in development)
- **Refresh tokens**: Long-lived (7 days) with automatic rotation
- **Token blacklist**: In-memory cache with database persistence
- **Token family tracking**: Detects and prevents token reuse attacks

### Role-Based Access Control (RBAC)

**Predefined Roles:**
- `SUPER_ADMIN`: Full platform access
- `ORG_ADMIN`: Full organization access
- `MANAGER`: Team management capabilities
- `USER`: Basic user permissions

**Key Permissions:**
- User management (create, read, update, delete)
- Organization management
- Parts management (CRUD + export)
- Business management (CRUD)
- API key management
- Audit log viewing

### Password Security

- **Hashing**: bcrypt with cost factor 12
- **Requirements**:
  - Minimum 12 characters
  - At least one uppercase letter
  - At least one lowercase letter
  - At least one number
  - At least one special character
- **History tracking**: Prevents reuse of last 5 passwords
- **Expiration**: Optional 90-day rotation policy
- **Account lockout**: 3 failed attempts = 15-minute lockout

### API Key Management

- **Generation**: 256-bit secure random tokens
- **Storage**: Hashed with bcrypt (never stored in plain text)
- **Scopes**: Fine-grained permission controls
- **Rate limiting**: Per-key configurable limits
- **Usage tracking**: Complete audit trail
- **Revocation**: Instant invalidation

### Security Features

- **Rate Limiting**: Different limits for different endpoints
- **CORS**: Configurable origins with credentials support
- **Security Headers**: Comprehensive CSP, HSTS, etc.
- **Audit Logging**: All security events logged
- **Request ID**: Traceability across services
- **Error Handling**: No sensitive data leakage

## 📚 API Endpoints

### Authentication

#### Register
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecureP@ssw0rd123",
  "firstName": "John",
  "lastName": "Doe",
  "organizationId": "org-123"
}
```

#### Login
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecureP@ssw0rd123"
}

Response: {
  "accessToken": "...",
  "refreshToken": "...",
  "expiresIn": 3600,
  "tokenType": "Bearer",
  "user": { ... }
}
```

#### Refresh Token
```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "..."
}
```

#### Get Current User
```http
GET /api/v1/auth/me
Authorization: Bearer <access_token>
```

#### Change Password
```http
POST /api/v1/auth/change-password
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "currentPassword": "OldP@ssw0rd123",
  "newPassword": "NewP@ssw0rd456",
  "confirmPassword": "NewP@ssw0rd456"
}
```

### API Keys

#### Create API Key
```http
POST /api/v1/api-keys
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "name": "My Service Integration",
  "scopes": ["read_part", "read_business"],
  "expiresAt": "2024-12-31T23:59:59Z"
}

Response: {
  "message": "API key created successfully",
  "apiKey": "PBF_...", // Only shown once!
  ...
}
```

#### List API Keys
```http
GET /api/v1/api-keys
Authorization: Bearer <access_token>
```

#### Revoke API Key
```http
DELETE /api/v1/api-keys/:id
Authorization: Bearer <access_token>
```

### Audit Logs

#### Get Audit Logs
```http
GET /api/v1/audit-logs?event=login&limit=100
Authorization: Bearer <access_token>
```

## 🔧 Configuration

### Environment Variables

**Required:**
```bash
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/parts_business_finder

# JWT Secrets (min 32 characters)
JWT_ACCESS_SECRET=your-secure-random-secret-min-32-chars
JWT_REFRESH_SECRET=your-secure-random-secret-min-32-chars-different

# Server
PORT=3000
NODE_ENV=development
```

**Optional (have defaults):**
```bash
# JWT Expiry
JWT_ACCESS_EXPIRES_IN=60m      # Development: 60m, Production: 15m
JWT_REFRESH_EXPIRES_IN=7d

# Password Policy
PASSWORD_MIN_LENGTH=12
PASSWORD_REQUIRE_UPPERCASE=true
PASSWORD_REQUIRE_LOWERCASE=true
PASSWORD_REQUIRE_NUMBERS=true
PASSWORD_REQUIRE_SYMBOLS=true
MAX_LOGIN_ATTEMPTS=3
ACCOUNT_LOCKOUT_DURATION=900000  # 15 minutes in milliseconds

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000      # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_AUTH_MAX_REQUESTS=5   # Stricter for auth endpoints
RATE_LIMIT_REFRESH_MAX_REQUESTS=60

# CORS
CORS_ORIGIN=http://localhost:3001
CORS_CREDENTIALS=true
```

## 🧪 Testing

Run the test suite:
```bash
# All tests
npm test

# API tests only
npm run test:api

# Database tests
npm run test:db

# Watch mode
npm run test:watch

# With coverage
npm run test:coverage
```

## 🗄️ Database

### Prisma Commands

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Create new migration
npm run migrate:dev -- --name migration_name

# Reset database (WARNING: deletes all data)
npm run db:reset

# View database in Prisma Studio
npm run db:studio
```

## 📊 Development

### Project Scripts

```bash
# Development
npm run dev              # Start API in development mode
npm run build            # Build all packages
npm run start            # Start production server

# Code Quality
npm run lint             # Lint all code
npm run lint:fix         # Lint and fix issues
npm run typecheck        # Type check all TypeScript

# Database
npm run db:migrate       # Run database migrations
npm run db:generate      # Generate Prisma client
npm run db:studio        # Open Prisma Studio
npm run studio           # Alias for db:studio

# Testing
npm test                 # Run all tests
npm run test:api         # Test API package
npm run test:db          # Test database package
```

### Code Style

- TypeScript with strict mode
- ESLint + Prettier for code formatting
- Conventional commits recommended
- No console.log - use the logger utility

## 🔒 Security Best Practices

### Password Management

1. **Never log passwords** - The audit service sanitizes sensitive data
2. **Strong password policy** - Enforced by default
3. **Account lockout** - Protects against brute force
4. **Password rotation** - Optional 90-day policy

### Token Management

1. **Store tokens securely** - Never in localStorage, use httpOnly cookies
2. **Rotate refresh tokens** - New token on each refresh
3. **Short-lived access tokens** - Minimize damage from token theft
4. **Blacklist on logout** - Immediate token invalidation

### API Security

1. **Rate limit everything** - Configurable per endpoint
2. **Validate all input** - Use DTOs with class-validator
3. **CORS configuration** - Restrict origins in production
4. **API key scopes** - Principle of least privilege

## 📈 Monitoring & Observability

### Logging

Structured JSON logging with Winston:
- **error.log**: All errors
- **combined.log**: All logs
- **exceptions.log**: Uncaught exceptions
- **rejections.log**: Unhandled rejections

### Key Metrics

- **Authentication events**: Login, logout, failures
- **Authorization denials**: Permission failures
- **API key usage**: Per-key analytics
- **Password changes**: Security tracking

## 🛠️ Troubleshooting

### Database Connection Issues
```bash
# Check PostgreSQL is running
pg_isready -h localhost -p 5432

# Test connection string
psql <DATABASE_URL>
```

### Migration Issues
```bash
# Reset and re-run migrations (DELETES DATA)
npm run db:reset

# Or manually roll back
npx prisma migrate resolve --rolled-back "migration_name"
```

### Token Issues

1. **"Token expired"** - Use refresh token to get new access token
2. **"Token revoked"** - User logged out, need to login again
3. **"Invalid token"** - Token malformed or signature invalid

### Permission Denied

1. Check user's roles: `GET /api/v1/auth/me`
2. Verify role has required permission
3. Check organization context

## 📝 License

Private/internal license - Parts Business Finder Platform

## 🤝 Contributing

This is an internal project managed by the development team.

## 📞 Support

For technical support, contact the development team.
