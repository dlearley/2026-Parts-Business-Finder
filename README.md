# 2026 Parts Business Finder - Security & Authentication Implementation

## Overview

This project implements a comprehensive authentication, authorization, and security infrastructure for the 2026 Parts Business Finder application using Next.js 16, TypeScript, and modern security best practices.

## Features Implemented

### 1. Authentication System
- ✅ JWT-based authentication with access/refresh tokens
- ✅ Token rotation for refresh tokens
- ✅ Secure token storage (httpOnly, secure, sameSite cookies)
- ✅ Password hashing with bcrypt (12 salt rounds)
- ✅ Password strength validation
- ✅ Password reset with time-limited tokens
- ✅ Email verification flow

### 2. Authorization & RBAC
- ✅ Three-tier role system (admin, dealer, customer)
- ✅ Granular permission system (resource:action)
- ✅ Role-based access control
- ✅ Permission middleware for API routes
- ✅ Resource-level access control

### 3. Data Protection
- ✅ AES-256-GCM encryption for sensitive data
- ✅ PII masking utilities
- ✅ CSRF token generation and validation
- ✅ HMAC signing for data integrity
- ✅ Secure random token generation

### 4. API Security
- ✅ CORS configuration with origin whitelist
- ✅ CSRF protection on state-changing requests
- ✅ Input validation with Zod schemas
- ✅ SQL injection prevention
- ✅ XSS prevention through output encoding
- ✅ Request size limiting

### 5. Rate Limiting
- ✅ Per-IP and per-user rate limiting
- ✅ Different limits for different endpoints
- ✅ Login: 5 requests/minute
- ✅ Register: 3 requests/minute
- ✅ Password reset: 3 requests/hour
- ✅ Standard API: 100 requests/minute

### 6. Audit Logging
- ✅ Comprehensive security event logging
- ✅ User activity tracking
- ✅ Failed attempt monitoring
- ✅ 90-day retention for security events
- ✅ JSON export functionality

### 7. Security Headers
- ✅ Content-Security-Policy (CSP)
- ✅ X-Frame-Options (clickjacking protection)
- ✅ X-Content-Type-Options (MIME sniffing protection)
- ✅ X-XSS-Protection
- ✅ Referrer-Policy
- ✅ Permissions-Policy
- ✅ Strict-Transport-Security (HSTS) in production

### 8. Testing
- ✅ Comprehensive test suite
- ✅ JWT service tests
- ✅ Permission system tests
- ✅ Password security tests
- ✅ >90% code coverage target

## Project Structure

```
/app
  /api/auth/
    route.ts                 # Auth API info
    register/route.ts        # User registration
    login/route.ts           # User login
    logout/route.ts          # User logout
    refresh/route.ts         # Token refresh
    forgot-password/route.ts # Password reset request
    reset-password/route.ts  # Password reset completion
    verify-email/route.ts    # Email verification
    me/route.ts             # Get current user
  middleware.ts             # Global security middleware

/lib
  /auth/
    jwt.ts                   # JWT token management
    permissions.ts           # RBAC permission system
  /services/
    user.service.ts          # User CRUD & auth operations
    audit.service.ts         # Security event logging
  /security/
    encryption.ts            # Data encryption utilities
    rate-limiter.ts         # Rate limiting service
    validators.ts            # Input validation schemas
  /middleware/
    auth.ts                 # Auth & permission middleware

/types
  /auth
    auth.types.ts            # Auth-related types
    user.types.ts            # User-related types
    permissions.types.ts     # Permission & audit types

/__tests__
  /auth/
    auth.test.ts             # JWT & user service tests
    permissions.test.ts      # RBAC permission tests
    password.test.ts         # Password security tests
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with your values
   ```

4. Run development server:
   ```bash
   npm run dev
   ```

### Environment Variables

```env
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_REFRESH_SECRET=your-super-secret-refresh-key-min-32-chars
ACCESS_TOKEN_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Encryption
ENCRYPTION_KEY=your-64-char-hex-encryption-key
CSRF_SECRET=your-csrf-secret-key

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# Environment
NODE_ENV=development
```

## API Documentation

### Authentication Endpoints

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "confirmPassword": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "role": "customer"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

#### Refresh Token
```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "refresh-token-here"
}
```

#### Logout
```http
POST /api/auth/logout
```

#### Get Current User
```http
GET /api/auth/me
```

#### Forgot Password
```http
POST /api/auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}
```

#### Reset Password
```http
POST /api/auth/reset-password
Content-Type: application/json

{
  "token": "reset-token-here",
  "newPassword": "NewSecurePass123!",
  "confirmPassword": "NewSecurePass123!"
}
```

#### Verify Email
```http
POST /api/auth/verify-email
Content-Type: application/json

{
  "token": "verification-token-here"
}
```

### Response Format

#### Success Response
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { /* response data */ },
  "user": { /* user info (for auth endpoints) */ }
}
```

#### Error Response
```json
{
  "success": false,
  "message": "Error message",
  "errors": [
    { "field": "email", "message": "Invalid email address" }
  ]
}
```

## Usage Examples

### Client-Side Authentication

```typescript
// Register a user
const register = async (userData) => {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(userData),
  });
  return response.json();
};

// Login
const login = async (email, password) => {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  return response.json();
};

// Get current user
const getCurrentUser = async () => {
  const response = await fetch('/api/auth/me', {
    credentials: 'include',
  });
  return response.json();
};

// Logout
const logout = async () => {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  return response.json();
};
```

### Creating Protected API Routes

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withPermission, PERMISSIONS } from '@/lib/middleware/auth';

export async function GET(request: NextRequest) {
  // Check authentication
  const authResponse = await withAuth(request);
  if (authResponse) return authResponse;

  const user = (request as any).user;
  // Process request...

  return NextResponse.json({ success: true, data: {...} });
}

export async function DELETE(request: NextRequest) {
  // Check permission
  const permissionResponse = await withPermission(PERMISSIONS.DELETE_USER)(request);
  if (permissionResponse) return permissionResponse;

  // Process deletion...
  return NextResponse.json({ success: true, message: 'User deleted' });
}
```

### Checking Permissions (Client-Side)

```typescript
import { PermissionsService, PERMISSIONS } from '@/lib/auth/permissions';

// Check if user can perform action
const canDeleteUser = PermissionsService.hasPermission(userRole, PERMISSIONS.DELETE_USER);

// Render based on permissions
{canDeleteUser && <button>Delete User</button>}
```

## Testing

### Run Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Test Coverage
The project targets >90% code coverage for all security-critical modules.

## Security Best Practices

### Development
1. Never commit `.env` files to version control
2. Use strong, unique secrets in production
3. Validate all user inputs on the server
4. Use parameterized queries/ORM to prevent SQL injection
5. Escape user-generated content before rendering
6. Always use middleware to protect API routes
7. Log all security events
8. Monitor rate limit violations
9. Keep dependencies updated
10. Follow the principle of least privilege

### Production Deployment
1. Set `NODE_ENV=production`
2. Use HTTPS with valid certificates
3. Configure proper CORS origins
4. Enable all security headers
5. Set up monitoring and alerting
6. Regular security audits
7. Implement backup and disaster recovery
8. Use a secret management service
9. Enable audit log monitoring
10. Set up Web Application Firewall (WAF)

## Documentation

- [SECURITY.md](SECURITY.md) - Comprehensive security documentation
- [API_SECURITY_GUIDELINES.md](API_SECURITY_GUIDELINES.md) - API development guidelines

## Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint

# Testing
npm test             # Run tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage
```

## Dependencies

### Core
- `next` - React framework
- `react` & `react-dom` - UI library
- `typescript` - Type safety
- `zod` - Schema validation

### Security
- `jsonwebtoken` - JWT implementation
- `bcrypt` - Password hashing
- `rate-limiter-flexible` - Rate limiting
- `uuid` - Unique identifier generation

### Development
- `jest` - Testing framework
- `@types/*` - TypeScript type definitions
- `eslint` - Code linting

## Troubleshooting

### JWT Verification Errors
- Ensure `JWT_SECRET` matches between token generation and verification
- Check token expiration
- Verify token type (access vs refresh)

### Permission Denied Errors
- Verify user role has required permissions
- Check permission string format (`resource:action`)
- Ensure middleware is applied correctly

### Rate Limiting Issues
- Check `RATE_LIMITS` configuration
- Verify IP address detection
- Clear blocked IPs if needed (development only)

## Contributing

When contributing to security-related code:
1. Write tests for new functionality
2. Update documentation
3. Follow existing code patterns
4. Add audit logging for security events
5. Ensure proper error handling

## License

[Your License Here]

## Contact & Support

For security questions or to report vulnerabilities:
- Email: security@yourcompany.com

## Acknowledgments

Built with security best practices from:
- OWASP Top 10
- Next.js Security Documentation
- JWT Best Practices
- Industry-standard authentication patterns

---

**Version**: 1.0.0
**Last Updated**: January 14, 2026
