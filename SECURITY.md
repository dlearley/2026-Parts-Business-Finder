# Security Documentation

## Overview

This document outlines the security architecture and best practices for the 2026 Parts Business Finder application.

## Table of Contents

1. [Authentication](#authentication)
2. [Authorization](#authorization)
3. [Data Protection](#data-protection)
4. [API Security](#api-security)
5. [Rate Limiting](#rate-limiting)
6. [Audit Logging](#audit-logging)
7. [Security Headers](#security-headers)
8. [Deployment Security Checklist](#deployment-security-checklist)

## Authentication

### JWT-Based Authentication

The application uses JSON Web Tokens (JWT) for authentication with the following characteristics:

- **Access Token**: 15-minute expiration
- **Refresh Token**: 7-day expiration with rotation
- **Token Storage**: HTTP-only, secure, sameSite cookies
- **Signing Algorithm**: HS256 (can be upgraded to RS256)

#### Token Structure

```typescript
interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
  type: 'access' | 'refresh';
}
```

#### Security Features

1. **Token Rotation**: Refresh tokens are rotated on each use
2. **Secure Storage**: Tokens stored in HTTP-only cookies to prevent XSS
3. **SameSite Protection**: Prevents CSRF attacks
4. **Automatic Refresh**: Clients can refresh tokens without re-authentication

#### Authentication Flow

1. User logs in with email/password
2. Server validates credentials and generates JWT pair
3. Server sets HTTP-only cookies with tokens
4. Client includes cookies automatically in requests
5. Server validates access token on protected routes
6. Client refreshes tokens using refresh token endpoint

### Password Security

- **Hashing Algorithm**: bcrypt with 12 salt rounds
- **Password Requirements**:
  - Minimum 8 characters
  - At least one uppercase letter
  - At least one lowercase letter
  - At least one number
  - At least one special character
- **Password Reset**: Time-limited tokens (1 hour expiration)
- **No Reuse Policy**: Optional - can be enabled

## Authorization

### Role-Based Access Control (RBAC)

The application implements a 3-tier RBAC system:

#### Roles

1. **Admin**: Full system access
2. **Dealer**: Inventory and order management
3. **Customer**: Browse and place orders

#### Permissions

Permissions are defined in the format: `resource:action`

Examples:
- `users:read` - Read user information
- `inventory:create` - Create inventory items
- `orders:manage` - Full order management

#### Permission Checking

```typescript
// Check single permission
PermissionsService.hasPermission('admin', 'users:manage')

// Check multiple permissions (any)
PermissionsService.hasAnyPermission('dealer', ['orders:create', 'orders:read'])

// Check multiple permissions (all)
PermissionsService.hasAllPermissions('admin', ['users:read', 'users:update'])

// Check resource action
PermissionsService.canPerformAction('customer', 'inventory', 'read')
```

### Protected Routes

API routes are protected using middleware functions:

```typescript
// Require authentication
await withAuth(request)

// Require specific permission
await withPermission('users:manage')(request)

// Require specific role
await requireRole('admin')(request)
```

## Data Protection

### Encryption at Rest

- **Algorithm**: AES-256-GCM
- **Key Management**: Environment-based with PBKDF2 key derivation
- **Usage**: Sensitive PII, API keys, credentials

### Encryption Methods

```typescript
// Encrypt string
const encrypted = EncryptionService.encrypt('sensitive data');

// Decrypt string
const decrypted = EncryptionService.decrypt(encrypted);

// Encrypt object
const encrypted = EncryptionService.encryptObject({ data: 'value' });
```

### Data Masking

The application provides utilities for masking sensitive data:

- **Email**: `j***@example.com`
- **Phone**: `***1234`
- **SSN**: `***-**-1234`
- **Credit Card**: `****1234`

## API Security

### CORS Configuration

Allowed origins are configured via environment variables:

```env
ALLOWED_ORIGINS=http://localhost:3000,https://yourdomain.com
```

CORS headers:
- `Access-Control-Allow-Origin`: Whitelisted origins only
- `Access-Control-Allow-Credentials`: `true` for same-origin requests
- `Access-Control-Allow-Methods`: GET, POST, PUT, DELETE, PATCH, OPTIONS
- `Access-Control-Allow-Headers`: Content-Type, Authorization, X-CSRF-Token

### CSRF Protection

- **Token Generation**: Server-generated tokens on GET requests
- **Token Storage**: Secure cookie
- **Validation**: Verified on state-changing requests (POST, PUT, DELETE)
- **Expiration**: 1 hour

### Input Validation

All API inputs are validated using Zod schemas:

```typescript
import { registerSchema } from '@/lib/security/validators';

const validation = Validator.validate(registerSchema, data);
if (!validation.success) {
  return { success: false, errors: validation.errors };
}
```

### SQL Injection Prevention

- No raw SQL queries
- Use parameterized queries/ORM
- Input sanitization for special characters

### XSS Prevention

- Output encoding for user-generated content
- Content Security Policy (CSP) headers
- HTTP-only cookies for auth tokens

## Rate Limiting

### Rate Limiting Strategy

Rate limiting is implemented using the token bucket algorithm with per-IP and per-user limits:

| Endpoint Type | Requests | Duration | Block Duration |
|---------------|----------|----------|----------------|
| Login | 5 | 1 minute | 15 minutes |
| Register | 3 | 1 minute | 10 minutes |
| Password Reset | 3 | 1 hour | 2 hours |
| Standard API | 100 | 1 minute | None |
| Strict API | 20 | 1 minute | None |
| Upload | 10 | 1 minute | None |

### Rate Limit Implementation

```typescript
const result = await RateLimiterService.consumeLoginRateLimit(email, ipAddress);

if (!result.success) {
  return { success: false, message: 'Too many attempts' };
}
```

### DDoS Protection

- IP blocking for repeated violations
- Request fingerprinting (documented for Cloudflare/WAF)
- Captcha challenges for suspicious activity (to be implemented)

## Audit Logging

### Audit Events

All security events are logged with the following information:

- User ID and email
- User role
- IP address
- User agent
- Event type
- Resource and action
- Success/failure status
- Timestamp
- Additional details

### Event Types

- `user_login`, `user_logout`, `user_registration`
- `password_changed`, `password_reset_requested`, `password_reset_completed`
- `email_verified`
- `role_assigned`, `permission_changed`
- `api_access_denied`, `suspicious_activity`
- `admin_action`, `token_refresh`
- `account_activated`, `account_deactivated`

### Audit Log Retention

- **Minimum**: 90 days for security events
- **Recommended**: 1 year for compliance
- **Maximum**: Unlimited for critical events

### Audit Log Export

```typescript
// Export logs as JSON
const logs = AuditService.exportLogs(startDate, endDate);
const json = AuditService.getLogsExportAsJson(startDate, endDate);
```

## Security Headers

### Implemented Headers

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; ...
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload (production only)
```

### CSP Directives

- `default-src 'self'`
- `script-src 'self' 'unsafe-eval' 'unsafe-inline'`
- `style-src 'self' 'unsafe-inline'`
- `img-src 'self' data: https:`
- `font-src 'self' data:`
- `connect-src 'self'`
- `frame-ancestors 'none'`
- `base-uri 'self'`
- `form-action 'self'`
- `manifest-src 'self'`

## Deployment Security Checklist

### Environment Configuration

- [ ] Update `JWT_SECRET` with a strong, random key (min 32 chars)
- [ ] Update `JWT_REFRESH_SECRET` with a different strong key
- [ ] Generate `ENCRYPTION_KEY` (64 hex characters)
- [ ] Set `CSRF_SECRET` to a random value
- [ ] Configure `ALLOWED_ORIGINS` for production domains
- [ ] Set `NODE_ENV=production`
- [ ] Configure SMTP settings for email notifications

### Database Security

- [ ] Enable SSL/TLS for database connections
- [ ] Use strong database credentials
- [ ] Implement database backups
- [ ] Configure database firewall rules
- [ ] Enable database audit logging

### Infrastructure Security

- [ ] Enable HTTPS/TLS with valid certificates
- [ ] Configure CDN with security features (Cloudflare recommended)
- [ ] Set up Web Application Firewall (WAF)
- [ ] Enable DDoS protection
- [ ] Configure security groups/firewall rules
- [ ] Enable intrusion detection/prevention

### Application Security

- [ ] Review and update dependencies regularly
- [ ] Enable security scanning in CI/CD
- [ ] Set up automated security patches
- [ ] Configure secret management (e.g., AWS Secrets Manager)
- [ ] Enable audit log monitoring and alerting
- [ ] Set up error tracking and monitoring
- [ ] Configure backup and disaster recovery

### Compliance

- [ ] Document data handling procedures
- [ ] Implement data retention policies
- [ ] Set up data breach notification procedures
- [ ] Conduct security audits and penetration testing
- [ ] Maintain security documentation
- [ ] Train staff on security best practices

## Security Incident Response

### Incident Classification

1. **Low**: Minor security issue, no data exposure
2. **Medium**: Limited data exposure or service disruption
3. **High**: Significant data exposure or system compromise
4. **Critical**: Widespread data breach or complete system compromise

### Response Steps

1. **Detection**: Identify and classify the incident
2. **Containment**: Isolate affected systems
3. **Eradication**: Remove the threat
4. **Recovery**: Restore services and data
5. **Lessons Learned**: Document and improve

### Incident Reporting

All security incidents should be reported to:
- Security team: security@yourcompany.com
- Management: management@yourcompany.com
- Affected users (if applicable)

## Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Next.js Security Best Practices](https://nextjs.org/docs/app/building-your-application/configuring/security-headers)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)
- [CSP Evaluator](https://csp-evaluator.withgoogle.com/)

## Security Contact

For security questions or to report vulnerabilities:
- Email: security@yourcompany.com
- Bug Bounty: [Link to bug bounty program]

**Last Updated**: January 14, 2026
