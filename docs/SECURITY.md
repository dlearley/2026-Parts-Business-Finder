# Security Guide

## Overview

This document outlines the security measures implemented in the Parts Business Finder API Gateway and best practices for secure deployment and usage.

## Authentication Security

### API Key Security

#### Key Generation
- **Algorithm**: Cryptographically secure random generation using `nanoid`
- **Length**: 32 characters minimum
- **Format**: `pbf_{environment}_{random}`
- **Entropy**: ~191 bits of entropy

#### Key Storage
- **Hashing**: Argon2id (memory-hard, resistant to GPU attacks)
- **Fast Lookup**: SHA-256 index for performance
- **Configuration**:
  - Memory cost: 64 MB
  - Time cost: 3 iterations
  - Parallelism: 4 threads

```javascript
// Argon2 configuration
{
  type: argon2.argon2id,
  memoryCost: 65536,    // 64 MB
  timeCost: 3,          // 3 iterations
  parallelism: 4        // 4 threads
}
```

#### Key Rotation
- **Recommended**: Rotate annually
- **Grace Period**: 30 days (configurable)
- **Process**:
  1. Generate new key
  2. Update applications with new key
  3. Old key continues working for grace period
  4. Old key automatically expires after grace period

### JWT Security

#### Token Configuration
- **Algorithm**: HS256 (HMAC with SHA-256)
- **Secret**: Minimum 32 characters, stored in environment variable
- **Expiration**: 
  - Access tokens: 1 hour (default)
  - Refresh tokens: 7 days (default)

#### Token Revocation
- All tokens stored in database with JTI (JWT ID)
- Tokens can be revoked individually or all tokens for a user
- Revoked tokens rejected on validation

### Best Practices

1. **Never log API keys or JWT tokens**
   - Keys shown only once at generation
   - Logs contain only key IDs, never full keys

2. **Use HTTPS only**
   - All API communication must use TLS 1.2+
   - Configure reverse proxy (nginx, Traefik) for TLS termination

3. **Rotate secrets regularly**
   - API keys: annually or on suspected compromise
   - JWT secret: annually or on breach

4. **Limit key scopes**
   - Grant minimum required permissions
   - Use scope-based authorization

## Rate Limiting Security

### DDoS Protection

#### Per-API-Key Limits
- Prevents individual key abuse
- Configurable per tier
- Tracked in Redis for distributed enforcement

#### Per-IP Limits
- Fallback for unauthenticated requests
- Prevents enumeration attacks
- Blocks brute force attempts

#### Endpoint-Specific Limits
- Resource-intensive endpoints have lower limits
- Import: 10 req/min
- Export: 50 req/min
- Search: 100 req/min
- Query: 1000 req/min

### Rate Limit Violations

All violations logged for security analysis:

```sql
SELECT 
  ip_address,
  api_key_id,
  COUNT(*) as violation_count,
  MAX(created_at) as last_violation
FROM rate_limit_violations
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY ip_address, api_key_id
ORDER BY violation_count DESC;
```

## Input Validation

### Request Validation

All requests validated against JSON schemas:

```javascript
{
  type: 'object',
  required: ['q'],
  properties: {
    q: { 
      type: 'string', 
      minLength: 1,
      maxLength: 500 
    },
    limit: { 
      type: 'number', 
      minimum: 1, 
      maximum: 100 
    }
  }
}
```

### Content-Type Enforcement
- `application/json` required for POST/PUT/PATCH
- Invalid content types rejected with 415 error

### Payload Size Limits
- Default: 1MB per request
- Configurable per endpoint
- Prevents memory exhaustion attacks

## SQL Injection Prevention

### Parameterized Queries

All database queries use prepared statements:

```javascript
// ✅ SAFE - Parameterized
await db.query(
  'SELECT * FROM api_keys WHERE key_id = $1',
  [keyId]
);

// ❌ UNSAFE - String concatenation
await db.query(
  `SELECT * FROM api_keys WHERE key_id = '${keyId}'`
);
```

### ORM Safety
- Using `pg` with parameterized queries
- No raw SQL string interpolation
- Query builder ensures safety

## Cross-Origin Resource Sharing (CORS)

### Configuration

```javascript
{
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key']
}
```

### Production Settings

```bash
# Allow specific origins
CORS_ORIGIN=https://app.example.com,https://dashboard.example.com

# Enable credentials
CORS_CREDENTIALS=true
```

## Security Headers

Implemented via `@fastify/helmet`:

```javascript
{
  contentSecurityPolicy: false,  // Disable for API
  xFrameOptions: { action: 'deny' },
  xContentTypeOptions: 'nosniff',
  referrerPolicy: { policy: 'no-referrer' },
  hsts: {
    maxAge: 31536000,  // 1 year
    includeSubDomains: true,
    preload: true
  }
}
```

## Environment Variables Security

### Sensitive Variables

Must be kept secret:

```bash
JWT_SECRET=<cryptographically-strong-random-string>
DATABASE_URL=postgresql://user:password@host:5432/db
REDIS_PASSWORD=<redis-password>
```

### Best Practices

1. **Never commit `.env` files**
   - Add to `.gitignore`
   - Use `.env.example` for templates

2. **Use secret management**
   - AWS Secrets Manager
   - HashiCorp Vault
   - Kubernetes Secrets

3. **Rotate secrets regularly**
   - Set expiration dates
   - Implement rotation procedures

4. **Minimal access**
   - Limit who can view secrets
   - Audit secret access

## Database Security

### Connection Security

```bash
# Use SSL/TLS for database connections
DATABASE_URL=postgresql://user:pass@host:5432/db?sslmode=require

# Connection pooling limits
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10
```

### Access Control

1. **Principle of least privilege**
   - Application user has only required permissions
   - No DROP, TRUNCATE, or admin permissions

2. **Read-only replicas**
   - Use for analytics and reporting
   - Prevents accidental data modification

### Data Encryption

1. **At rest**
   - Enable PostgreSQL encryption
   - Encrypt backups

2. **In transit**
   - Use SSL/TLS for connections
   - Verify certificates

## Redis Security

### Configuration

```bash
# Require authentication
REDIS_PASSWORD=<strong-password>

# Bind to specific interface
REDIS_HOST=127.0.0.1

# Use specific database
REDIS_DB=0
```

### Access Control

1. **Network isolation**
   - Not exposed to internet
   - Firewall rules restrict access

2. **Authentication required**
   - Set strong password
   - Rotate regularly

## Monitoring & Alerting

### Security Alerts

Configure alerts for:

1. **High rate limit violations**
   ```
   rate_limit_violations > 100/min
   ```

2. **Failed authentication attempts**
   ```
   401_responses > 50/min
   ```

3. **Unusual traffic patterns**
   ```
   requests > 2x baseline
   ```

4. **Database connection errors**
   ```
   db_errors > 10/min
   ```

### Audit Logging

All security-relevant events logged:

- API key creation/revocation
- JWT token generation/revocation
- Rate limit violations
- Failed authentication attempts
- Permission denied errors

Query audit log:

```sql
SELECT 
  created_at,
  method,
  path,
  response_status,
  ip_address,
  user_agent
FROM api_request_logs
WHERE response_status IN (401, 403, 429)
  AND created_at > NOW() - INTERVAL '1 hour'
ORDER BY created_at DESC;
```

## Incident Response

### Compromised API Key

1. **Revoke immediately**
   ```bash
   curl -X DELETE http://localhost:3000/api-keys/<key-id> \
     -H "X-API-Key: <admin-key>" \
     -d '{"reason": "Compromised"}'
   ```

2. **Generate new key**
   ```bash
   npm run generate-api-key
   ```

3. **Review access logs**
   ```sql
   SELECT * FROM api_request_logs 
   WHERE api_key_id = <compromised-key-id>
   ORDER BY created_at DESC;
   ```

4. **Notify affected parties**

### Suspected Attack

1. **Identify source**
   ```sql
   SELECT ip_address, COUNT(*) as requests
   FROM rate_limit_violations
   WHERE created_at > NOW() - INTERVAL '1 hour'
   GROUP BY ip_address
   ORDER BY requests DESC;
   ```

2. **Block at firewall**
   ```bash
   # Example with iptables
   iptables -A INPUT -s <attacker-ip> -j DROP
   ```

3. **Review and adjust rate limits**

4. **Document incident**

### Data Breach

1. **Isolate affected systems**
2. **Preserve evidence**
3. **Notify security team**
4. **Follow incident response plan**
5. **Notify affected users (if required)**

## Security Checklist

### Pre-Deployment

- [ ] Change all default passwords
- [ ] Set strong JWT_SECRET (32+ characters)
- [ ] Configure CORS for specific origins
- [ ] Enable HTTPS/TLS
- [ ] Set up firewall rules
- [ ] Configure rate limits
- [ ] Enable audit logging
- [ ] Set up monitoring alerts
- [ ] Review database permissions
- [ ] Encrypt backups

### Post-Deployment

- [ ] Test authentication
- [ ] Test rate limiting
- [ ] Verify HTTPS working
- [ ] Check logs are being written
- [ ] Verify alerts are firing
- [ ] Test API key rotation
- [ ] Review access patterns
- [ ] Audit user permissions

### Regular Maintenance

- [ ] Rotate JWT secret (annually)
- [ ] Review and revoke unused API keys
- [ ] Update dependencies
- [ ] Review security logs
- [ ] Test backup restoration
- [ ] Update documentation
- [ ] Security training for team

## Reporting Security Issues

If you discover a security vulnerability:

1. **Do not** open a public issue
2. Email: security@partsbusinessfinder.com
3. Include:
   - Description of vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if available)

We will respond within 48 hours.

## Compliance

### GDPR
- API request logs contain personal data (IP addresses)
- Implement data retention policy (30 days recommended)
- Provide data export/deletion on request

### PCI DSS
- Do not store credit card data in API gateway
- Use separate payment processor
- Maintain PCI compliance documentation

## References

- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)
- [Argon2 Specification](https://github.com/P-H-C/phc-winner-argon2)
- [JWT Best Practices](https://tools.ietf.org/html/rfc8725)
- [PostgreSQL Security](https://www.postgresql.org/docs/current/security.html)
