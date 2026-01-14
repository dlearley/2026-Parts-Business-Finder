# API Security Best Practices

## 1. Key Rotation
- Rotate keys monthly
- Support multiple active keys during transition
- Immediate key revocation capability
- Audit trail of rotations

## 2. IP Whitelisting
- Optional IP restrictions
- Multiple IPs per key
- CIDR notation support

## 3. Scope Limiting (Least Privilege)
- Grant minimum necessary scopes
- Scope validation on each request
- Clear scope documentation

## 4. HTTPS Enforcement
- All endpoints HTTPS only
- HSTS headers
- Certificate pinning (optional)

## 5. Request Signing
- Optional for sensitive operations
- Prevent man-in-the-middle
- Timestamp validation

## 6. CORS Configuration
- Browser API access restricted
- Only allow necessary origins
- No credentials in browser requests

## 7. Timeout Handling
- Request timeout: 30 seconds
- Connection timeout: 10 seconds
- Client-side retry logic
