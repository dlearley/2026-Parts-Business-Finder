# API Security Guidelines

## Overview

This document provides guidelines for securely developing and consuming APIs in the 2026 Parts Business Finder application.

## Table of Contents

1. [Authentication Requirements](#authentication-requirements)
2. [Protected Endpoints](#protected-endpoints)
3. [Authorization Patterns](#authorization-patterns)
4. [Error Handling](#error-handling)
5. [Rate Limiting](#rate-limiting)
6. [CORS and CSRF](#cors-and-csrf)
7. [Input Validation](#input-validation)
8. [Response Formatting](#response-formatting)
9. [Best Practices](#best-practices)

## Authentication Requirements

### When Authentication is Required

Authentication is required for:
- All API routes except `/api/auth/*`
- Routes that access user-specific data
- Routes that perform state-changing operations

### Authentication Headers

Authentication is handled via HTTP-only cookies. No manual header manipulation is required by clients.

### Token Refresh

Access tokens expire after 15 minutes. Refresh tokens are valid for 7 days.

**Automatic Refresh Strategy:**
1. Client makes API request
2. If 401 Unauthorized is received, call `/api/auth/refresh`
3. Retry the original request with new token

```typescript
async function fetchWithRefresh(url: string, options?: RequestInit) {
  let response = await fetch(url, {
    ...options,
    credentials: 'include',
  });

  if (response.status === 401) {
    // Try to refresh token
    const refreshResponse = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    });

    if (refreshResponse.ok) {
      // Retry original request
      response = await fetch(url, {
        ...options,
        credentials: 'include',
      });
    }
  }

  return response;
}
```

## Protected Endpoints

### Authentication Middleware

Use authentication middleware to protect endpoints:

```typescript
import { withAuth } from '@/lib/middleware/auth';

export async function GET(request: NextRequest) {
  const authResponse = await withAuth(request);
  if (authResponse) return authResponse;

  // Authenticated - proceed with request
  const user = (request as any).user;
  // ...
}
```

### Permission Middleware

Use permission middleware for role-based access control:

```typescript
import { withPermission, PERMISSIONS } from '@/lib/middleware/auth';

export async function DELETE(request: NextRequest) {
  const permissionResponse = await withPermission(PERMISSIONS.DELETE_USER)(request);
  if (permissionResponse) return permissionResponse;

  // User has permission - proceed
  // ...
}
```

### Role Middleware

Use role middleware for simple role checks:

```typescript
import { requireAdmin, requireDealerOrAdmin } from '@/lib/middleware/auth';

export async function GET(request: NextRequest) {
  const adminResponse = await requireAdmin()(request);
  if (adminResponse) return adminResponse;

  // User is admin - proceed
  // ...
}
```

## Authorization Patterns

### Permission Checking

**Server-side:**
```typescript
import { PermissionsService } from '@/lib/auth/permissions';

// Check single permission
if (PermissionsService.hasPermission(user.role, PERMISSIONS.MANAGE_USERS)) {
  // Allow operation
}

// Check resource action
if (PermissionsService.canPerformAction(user.role, 'inventory', 'create')) {
  // Allow operation
}
```

**Client-side (for UI):**
```typescript
// Check if user can perform action
const canDeleteUser = PermissionsService.hasPermission(userRole, 'users:delete');

// Render UI based on permissions
{canDeleteUser && <button>Delete User</button>}
```

### Resource Ownership

For user-specific resources, verify ownership:

```typescript
const user = (request as any).user;
const resource = getResourceById(resourceId);

if (resource.userId !== user.userId && !PermissionsService.isAdmin(user.role)) {
  return NextResponse.json(
    { success: false, message: 'Unauthorized' },
    { status: 403 }
  );
}
```

## Error Handling

### Standard Error Response Format

```typescript
{
  success: false,
  message: 'Human-readable error message',
  errors?: Array<{ field: string; message: string }>,
  remaining?: number // For rate limiting
}
```

### HTTP Status Codes

| Status | Usage |
|--------|-------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request (validation errors) |
| 401 | Unauthorized (no auth or invalid token) |
| 403 | Forbidden (insufficient permissions) |
| 404 | Not Found |
| 409 | Conflict (duplicate resource) |
| 413 | Payload Too Large |
| 429 | Too Many Requests |
| 500 | Internal Server Error |

### Error Messages

**Do not expose:**
- Internal stack traces in production
- Sensitive information
- Database errors

**Do expose:**
- Validation errors with field names
- Permission denied messages
- General error descriptions

```typescript
// Good
{
  success: false,
  message: 'Validation failed',
  errors: [
    { field: 'email', message: 'Invalid email address' },
    { field: 'password', message: 'Password too short' }
  ]
}

// Bad
{
  success: false,
  message: 'Database error: duplicate key value violates unique constraint "users_email_key"'
}
```

## Rate Limiting

### Standard API Rate Limits

- **Standard Endpoints**: 100 requests per minute
- **Strict Endpoints**: 20 requests per minute
- **Upload Endpoints**: 10 requests per minute

### Rate Limit Response

```typescript
{
  success: false,
  message: 'Too many requests. Please try again later.',
  remaining: 0
}
```

### Handling Rate Limits

```typescript
const response = await fetch(url);
const data = await response.json();

if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After');
  const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : 60000;

  setTimeout(() => {
    // Retry after wait time
  }, waitTime);
}
```

## CORS and CSRF

### CORS Configuration

CORS is configured in middleware. Allowed origins are set via environment:

```env
ALLOWED_ORIGINS=http://localhost:3000,https://yourdomain.com
```

### CSRF Token Usage

**Client-side:**
```typescript
// Get CSRF token from cookie
const csrfToken = document.cookie
  .split('; ')
  .find(row => row.startsWith('csrf_token='))
  ?.split('=')[1];

// Include in state-changing requests
fetch('/api/resource', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken,
  },
  body: JSON.stringify(data),
  credentials: 'include',
});
```

**Note:** CSRF protection is automatically handled by middleware for state-changing requests.

## Input Validation

### Validation Schema Definition

Define Zod schemas for all inputs:

```typescript
import { z } from 'zod';

export const createInventorySchema = z.object({
  name: z.string().min(3).max(100),
  partNumber: z.string().min(1),
  category: z.string().min(1),
  price: z.number().positive(),
  quantity: z.number().int().min(0),
  description: z.string().optional(),
});
```

### Validation in API Routes

```typescript
import { Validator } from '@/lib/security/validators';
import { createInventorySchema } from '@/lib/validators';

export async function POST(request: NextRequest) {
  const body = await request.json();

  // Validate input
  const validation = Validator.validate(createInventorySchema, body);
  if (!validation.success) {
    const errors = Validator.formatZodError(validation.errors);
    return NextResponse.json(
      {
        success: false,
        message: 'Validation failed',
        errors,
      },
      { status: 400 }
    );
  }

  // Sanitize input
  const sanitizedData = Validator.sanitizeObject(validation.data);

  // Proceed with sanitized data
  // ...
}
```

### Common Validation Patterns

```typescript
// Required string
z.string().min(1, 'Field is required')

// Email validation
z.string().email('Invalid email address')

// Number range
z.number().min(0).max(100)

// Optional field
z.string().optional()

// Enum values
z.enum(['active', 'inactive', 'pending'])

// UUID validation
z.string().uuid('Invalid UUID')

// Date validation
z.coerce.date()

// Object validation
z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  // ...
})

// Array validation
z.array(z.object({
  // item schema
})).min(1)
```

### Input Sanitization

Always sanitize user input:

```typescript
import { Validator } from '@/lib/security/validators';

// Sanitize string
const cleanEmail = Validator.sanitizeEmail(email);

// Sanitize object
const cleanData = Validator.sanitizeObject(userData);

// Escape HTML for output
const safeHTML = Validator.escapeHtml(userInput);
```

## Response Formatting

### Standard Success Response

```typescript
{
  success: true,
  message: 'Operation successful',
  data?: any,
  user?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    // ...
  }
}
```

### Pagination Response

```typescript
{
  success: true,
  message: 'Items retrieved',
  data: {
    items: Array<any>,
    pagination: {
      page: 1,
      limit: 20,
      total: 100,
      totalPages: 5,
      hasNextPage: true,
      hasPrevPage: false
    }
  }
}
```

### Validation Error Response

```typescript
{
  success: false,
  message: 'Validation failed',
  errors: [
    {
      field: 'email',
      message: 'Invalid email address'
    },
    {
      field: 'password',
      message: 'Password must be at least 8 characters'
    }
  ]
}
```

## Best Practices

### 1. Always Validate Input

Never trust user input. Always validate on the server side:

```typescript
// ❌ Bad - No validation
export async function POST(request: NextRequest) {
  const body = await request.json();
  await createItem(body);
}

// ✅ Good - With validation
export async function POST(request: NextRequest) {
  const body = await request.json();
  const validation = Validator.validate(itemSchema, body);
  if (!validation.success) {
    return NextResponse.json({ success: false, errors: validation.errors }, { status: 400 });
  }
  await createItem(validation.data);
}
```

### 2. Use Prepared Statements

Never concatenate user input into queries:

```typescript
// ❌ Bad - SQL injection vulnerable
const query = `SELECT * FROM users WHERE email = '${email}'`;

// ✅ Good - Parameterized
const query = 'SELECT * FROM users WHERE email = $1';
const result = await db.query(query, [email]);
```

### 3. Check Permissions

Always check user permissions before performing actions:

```typescript
// ❌ Bad - No permission check
export async function DELETE(request: NextRequest) {
  await deleteUser(userId);
}

// ✅ Good - With permission check
export async function DELETE(request: NextRequest) {
  const permissionResponse = await withPermission(PERMISSIONS.DELETE_USER)(request);
  if (permissionResponse) return permissionResponse;

  await deleteUser(userId);
}
```

### 4. Log Security Events

Log all important security events:

```typescript
import { AuditService, AuditEventType } from '@/services/audit.service';

await AuditService.logAuditEvent({
  eventType: AuditEventType.USER_LOGIN,
  userId: user.id,
  userEmail: user.email,
  userRole: user.role,
  ipAddress: getClientIp(request),
  userAgent: request.headers.get('user-agent'),
  success: true,
});
```

### 5. Use Secure Error Messages

Don't leak sensitive information in error messages:

```typescript
// ❌ Bad - Leaks database information
return NextResponse.json(
  { error: 'Database error: table users does not exist' },
  { status: 500 }
);

// ✅ Good - Generic error message
return NextResponse.json(
  { success: false, message: 'An error occurred. Please try again later.' },
  { status: 500 }
);
```

### 6. Implement Rate Limiting

Protect endpoints from abuse:

```typescript
// ❌ Bad - No rate limiting
export async function POST(request: NextRequest) {
  await processLogin(credentials);
}

// ✅ Good - With rate limiting
export async function POST(request: NextRequest) {
  const rateLimitResult = await RateLimiterService.consumeLoginRateLimit(
    email,
    ipAddress
  );

  if (!rateLimitResult.success) {
    return NextResponse.json(
      { success: false, message: 'Too many attempts' },
      { status: 429 }
    );
  }

  await processLogin(credentials);
}
```

### 7. Sanitize Output

Escape user-generated content before rendering:

```typescript
// ❌ Bad - XSS vulnerable
<div>{userComment}</div>

// ✅ Good - Escaped output
<div>{escapeHtml(userComment)}</div>
```

### 8. Use HTTPS Only

Always enforce HTTPS in production:

```typescript
// In middleware or config
if (process.env.NODE_ENV === 'production' && !request.headers.get('x-forwarded-proto')?.includes('https')) {
  const httpsUrl = `https://${request.headers.get('host')}${request.url}`;
  return NextResponse.redirect(httpsUrl, 301);
}
```

### 9. Keep Secrets Secure

Never commit secrets to version control:

```typescript
// ❌ Bad - Hardcoded secret
const secret = 'my-secret-key-123';

// ✅ Good - Environment variable
const secret = process.env.SECRET_KEY;

// ❌ Bad - In git
// JWT_SECRET=my-secret-key

// ✅ Good - In .env.example
// JWT_SECRET=your-secret-key-here
```

### 10. Monitor and Alert

Set up monitoring for security events:

- Failed login attempts
- Permission denied errors
- Rate limit hits
- Unusual traffic patterns
- API errors

## API Endpoint Examples

### Public Endpoint

```typescript
export async function GET(request: NextRequest) {
  const items = await getPublicItems();

  return NextResponse.json({
    success: true,
    data: { items },
  });
}
```

### Authenticated Endpoint

```typescript
export async function GET(request: NextRequest) {
  const authResponse = await withAuth(request);
  if (authResponse) return authResponse;

  const user = (request as any).user;
  const items = await getUserItems(user.userId);

  return NextResponse.json({
    success: true,
    data: { items },
  });
}
```

### Protected Endpoint

```typescript
export async function DELETE(request: NextRequest) {
  const permissionResponse = await withPermission(PERMISSIONS.DELETE_USER)(request);
  if (permissionResponse) return permissionResponse;

  const userId = request.nextUrl.searchParams.get('userId');
  await deleteUser(userId);

  return NextResponse.json({
    success: true,
    message: 'User deleted',
  });
}
```

### Role-Restricted Endpoint

```typescript
export async function POST(request: NextRequest) {
  const adminResponse = await requireAdmin()(request);
  if (adminResponse) return adminResponse;

  const data = await request.json();
  const result = await performAdminAction(data);

  return NextResponse.json({
    success: true,
    data: result,
  });
}
```

**Last Updated**: January 14, 2026
