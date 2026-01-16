# Quick Start Guide - Parts Business Finder API

This guide will help you get the authentication system up and running without interactive prompts.

## Prerequisites

- Node.js 20.0.0+
- npm 10.0.0+
- PostgreSQL 14+
- Git

## Automated Setup

### 1. Environment Setup

Copy the environment file:
```bash
cp apps/api/.env.example apps/api/.env
```

Generate secure JWT secrets:
```bash
# Generate 64-character random strings for JWT secrets
ACCESS_SECRET=$(openssl rand -base64 64)
REFRESH_SECRET=$(openssl rand -base64 64)

# Update .env file
sed -i "s/JWT_ACCESS_SECRET=.*/JWT_ACCESS_SECRET=$ACCESS_SECRET/" apps/api/.env
sed -i "s/JWT_REFRESH_SECRET=.*/JWT_REFRESH_SECRET=$REFRESH_SECRET/" apps/api/.env
```

### 2. Database Setup

```bash
# Create database (if you have PostgreSQL permissions)
createdb parts_business_finder || echo "Database may already exist"

# Or manually create database:
# psql -c "CREATE DATABASE parts_business_finder;"

# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Build the Project

```bash
npm run build
```

### 5. Start the Server

```bash
npm run dev
```

The API will be available at `http://localhost:3000`.

## Testing the Authentication System

### 1. Health Check

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "version": "1.0.0"
}
```

### 2. Create Initial Organization and User

First, you need to create an organization and an organization admin user. This can be done directly in the database or via API once you have a super admin.

**Via Prisma Studio:**
```bash
npm run db:studio
```

Create:
1. An organization
2. A role with name "org_admin" 
3. A user with org_admin role

### 3. Register a New User

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecureP@ssw0rd123",
    "firstName": "Test",
    "lastName": "User",
    "organizationId": "<your-org-id>"
  }'
```

### 4. Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecureP@ssw0rd123"
  }'
```

Expected response:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 3600,
  "tokenType": "Bearer",
  "user": {
    "id": "user-123",
    "email": "test@example.com",
    "firstName": "Test",
    "lastName": "User",
    "isEmailVerified": false,
    "roles": ["user"],
    "organizationId": "org-123",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### 5. Use Access Token

```bash
export ACCESS_TOKEN="your-access-token-here"

curl -X GET http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

### 6. Create an API Key

```bash
curl -X POST http://localhost:3000/api/v1/api-keys \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Integration",
    "scopes": ["read_part", "read_business"]
  }'
```

Save the API key from the response - it's only shown once!

### 7. Use API Key

```bash
export API_KEY="PBF_abc123..."

curl -X GET http://localhost:3000/api/v1/parts \
  -H "X-API-Key: $API_KEY"
```

### 8. Refresh Access Token

```bash
curl -X POST http://localhost:3000/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "your-refresh-token"
  }'
```

### 9. View Audit Logs

```bash
curl -X GET "http://localhost:3000/api/v1/audit-logs?limit=10" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

## Testing

Run the test suite:
```bash
npm test
npm run test:api
```

## Database Management

```bash
# View database
npm run db:studio

# Reset database (WARNING: loses all data)
npm run db:reset
```

## Troubleshooting

### Server won't start
1. Check if port 3000 is in use: `lsof -i :3000`
2. Check database connection: `npm run db:studio`
3. Check logs: `cat apps/api/logs/error.log`

### Authentication fails
1. Verify JWT secrets are set in `.env`
2. Check user exists: Look in Prisma Studio
3. Check password: Try login with known credentials
4. Check account lockout: Look for `accountLockedUntil` in User table

### Database connection errors
1. Verify PostgreSQL is running: `pg_isready -h localhost -p 5432`
2. Check DATABASE_URL in `.env`
3. Verify database exists: `psql -l | grep parts_business_finder`

## API Documentation

Key endpoints:
- Authentication: `/api/v1/auth/*`
- API Keys: `/api/v1/api-keys/*`
- Audit Logs: `/api/v1/audit-logs/*`
- Health: `/api/v1/health`

Default port: 3000

## Security Notes

- JWT secrets MUST be at least 32 characters
- All secrets should be different between environments
- API keys are only shown once upon creation
- Store API keys securely - they provide direct access
- Use appropriate rate limits in production
- Configure CORS origins for your frontend

## Next Steps

1. Set up email service for password reset and verification
2. Configure production database
3. Set up monitoring and logging
4. Add more RBAC roles as needed
5. Implement additional security features (2FA, etc.)

## Support

For issues or questions, refer to the main documentation or check logs in `apps/api/logs/`.
