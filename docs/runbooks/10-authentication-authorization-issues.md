# Runbook: Authentication and Authorization Issues

## Overview

This runbook provides step-by-step procedures for detecting, diagnosing, and resolving authentication and authorization issues at Parts Business Finder.

---

## Detection

### Alert Conditions

**Critical Alerts (P0):**
- Authentication service 100% down for 5 minutes
- All users unable to log in
- Critical security breach detected
- Unauthorized access confirmed

**Warning Alerts (P1/P2):**
- Authentication error rate > 25% for 10 minutes
- Authorization errors (403) > 10% for 15 minutes
- Token expiration failures
- Session issues reported

### Manual Detection Indicators
- Users unable to log in
- Authorization errors (403 Forbidden)
- Session timeouts
- Support tickets about access issues
- Security alerts from monitoring

---

## Initial Assessment (5 minutes)

### Step 1: Confirm the Issue

**Check authentication service health:**
```bash
# Check auth service status
kubectl get pods -l app=auth-service -n production

# Test authentication endpoint
curl -f https://api.partsfinder.com/health/auth

# Test token endpoint
curl -X POST 'https://api.partsfinder.com/auth/token' \
  -H 'Content-Type: application/json' \
  -d '{"username": "test", "password": "test"}'
```

**Expected Results:**
- Auth service pods: Running and ready
- Health endpoint: 200 OK
- Token endpoint: Either 401 (invalid credentials) or 200 (valid)

### Step 2: Check Authorization

**Test authorization:**
```bash
# Test protected endpoint with valid token
TOKEN="<valid-token>"
curl -X GET 'https://api.partsfinder.com/v1/customers' \
  -H "Authorization: Bearer $TOKEN"

# Check authorization errors
kubectl logs -l app=api -n production --since=15m | grep -i "403\|forbidden\|authorization"
```

### Step 3: Check Token/Certificate Status

**Check JWT signing key:**
```bash
# Check JWT secret/configuration
kubectl get secret jwt-config -n production -o yaml

# Check token validation
kubectl exec -it <api-pod> -n production -- python -c "
import jwt
token = '$TOKEN'
try:
    decoded = jwt.decode(token, options={'verify_signature': False})
    print('Valid token format')
    print(decoded)
except:
    print('Invalid token format')
"
```

---

## Diagnosis (10-15 minutes)

### Diagnostic Flowchart

```
Authentication/Authorization Issues
    │
    ├─ Auth service down?
    │   ├─ YES → Check auth service infrastructure
    │   └─ NO → Check token generation
    │
    ├─ Token generation failing?
    │   ├─ YES → Check JWT configuration
    │   └─ NO → Check token validation
    │
    ├─ Token validation failing?
    │   ├─ YES → Check key rotation/certificates
    │   └─ NO → Check authorization logic
    │
    ├─ Authorization failures (403)?
    │   ├─ YES → Check permissions/roles
    │   └─ NO → Check session management
    │
    └─ Session issues?
        ├─ YES → Check session store
        └─ NO → Check rate limiting
```

### Common Scenarios

#### Scenario 1: Auth Service Down

**Symptoms:**
- Auth service pods not running
- All authentication failing
- 502/503 errors on auth endpoints

**Diagnosis:**
```bash
# Check auth service pod status
kubectl get pods -l app=auth-service -n production

# Check auth service logs
kubectl logs -l app=auth-service -n production --tail=100

# Check pod events
kubectl get events --sort-by='.lastTimestamp' -n production | grep auth-service

# Check resource usage
kubectl top pods -l app=auth-service -n production
```

**Common Causes:**
- Pod crash (OOMKilled)
- Configuration errors
- Database connection failures
- Resource exhaustion
- Deployment failures

#### Scenario 2: Token Generation Failing

**Symptoms:**
- Users can't log in
- Invalid token errors
- JWT signing errors

**Diagnosis:**
```bash
# Check auth service logs for JWT errors
kubectl logs -l app=auth-service -n production --since=30m | grep -i "jwt\|token\|signing"

# Check JWT secret exists
kubectl get secret jwt-signing-key -n production

# Test token generation manually
kubectl exec -it <auth-pod> -n production -- python -c "
import jwt
import time
payload = {'user_id': 123, 'exp': int(time.time()) + 3600}
secret = 'test-secret'
token = jwt.encode(payload, secret, algorithm='HS256')
print('Token:', token)
"

# Check JWT configuration
kubectl get configmap auth-config -n production -o yaml | grep -i jwt
```

**Common Causes:**
- JWT signing key missing
- JWT secret corrupted
- Algorithm mismatch
- Clock skew (exp timestamp issues)
- Secret rotation issues

#### Scenario 3: Token Validation Failing

**Symptoms:**
- Valid tokens rejected
- 401 Unauthorized errors
- Signature validation errors

**Diagnosis:**
```bash
# Check API logs for validation errors
kubectl logs -l app=api -n production --since=30m | grep -i "jwt\|validation\|signature"

# Test token validation
kubectl exec -it <api-pod> -n production -- python -c "
import jwt
token = '$TOKEN'
secret = 'your-secret-here'
try:
    decoded = jwt.decode(token, secret, algorithms=['HS256'])
    print('Valid token')
    print(decoded)
except jwt.ExpiredSignatureError:
    print('Token expired')
except jwt.InvalidTokenError as e:
    print('Invalid token:', e)
"

# Check if secrets match between services
kubectl get secret jwt-signing-key -n production -o jsonpath='{.data.key}' | base64 -d
```

**Common Causes:**
- JWT secrets don't match between services
- Key rotation not synchronized
- Token expired
- Algorithm mismatch
- Secret corrupted during deployment

#### Scenario 4: Authorization Failures (403)

**Symptoms:**
- Users can log in but can't access resources
- 403 Forbidden errors
- Permission errors

**Diagnosis:**
```bash
# Check authorization errors
kubectl logs -l app=api -n production --since=30m | grep -i "403\|forbidden\|permission"

# Check user permissions in database
kubectl exec -it postgres-primary -- psql -c "
  SELECT u.id, u.email, r.name as role
  FROM users u
  LEFT JOIN user_roles ur ON u.id = ur.user_id
  LEFT JOIN roles r ON ur.role_id = r.id
  WHERE u.id = 123;
"

# Check RBAC configuration
kubectl get configmap rbac-config -n production -o yaml

# Check policy enforcement point (PEP) logs
kubectl logs -l app=auth-service -n production --since=30m | grep -i "rbac\|policy"
```

**Common Causes:**
- Missing role assignments
- Role permissions incorrect
- Policy configuration errors
- Database permission sync issues
- Caching issues (stale permissions)

#### Scenario 5: Session Issues

**Symptoms:**
- Frequent session timeouts
- Users logged out unexpectedly
- Session store errors

**Diagnosis:**
```bash
# Check session store (Redis)
kubectl exec -it redis-master -- redis-cli DBSIZE
kubectl exec -it redis-master -- redis-cli --scan --pattern "session:*"

# Check session TTL
kubectl exec -it redis-master -- redis-cli TTL "session:user123"

# Check session errors in logs
kubectl logs -l app=auth-service -n production --since=30m | grep -i "session"

# Check session configuration
kubectl get configmap auth-config -n production -o yaml | grep -i session
```

**Common Causes:**
- Session store issues
- TTL configuration too aggressive
- Session key generation issues
- Redis connection issues
- Session serialization errors

---

## Mitigation Strategies

### Immediate Mitigation (0-15 minutes)

#### If Auth Service Down

**Option 1: Restart Auth Service**
```bash
# Restart auth service pods
kubectl rollout restart deployment/auth-service -n production

# Monitor startup
kubectl get pods -l app=auth-service -n production -w

# Verify health
curl -f https://api.partsfinder.com/health/auth
```

**Option 2: Scale Up Auth Service**
```bash
# Increase replica count
kubectl scale deployment auth-service --replicas=5 -n production

# Monitor
kubectl get pods -l app=auth-service -n production
```

**Option 3: Rollback Last Deployment**
```bash
# Check rollout history
kubectl rollout history deployment/auth-service -n production

# Rollback to previous version
kubectl rollout undo deployment/auth-service -n production

# Monitor rollback
kubectl rollout status deployment/auth-service -n production
```

#### If Token Generation Failing

**Option 1: Restore JWT Secret**
```bash
# Restore from backup if available
kubectl get secret jwt-signing-key-backup -n production -o yaml

# Restore secret
kubectl create secret generic jwt-signing-key \
  --from-literal=key="$(kubectl get secret jwt-signing-key-backup -n production -o jsonpath='{.data.key}' | base64 -d)" \
  --dry-run=client -o yaml | kubectl apply -f - -n production

# Restart auth service
kubectl rollout restart deployment/auth-service -n production
kubectl rollout restart deployment/api -n production
```

**Option 2: Generate New JWT Secret**
```bash
# Generate new secret
NEW_SECRET=$(openssl rand -base64 32)

# Update secret
kubectl create secret generic jwt-signing-key \
  --from-literal="$NEW_SECRET" \
  --dry-run=client -o yaml | kubectl apply -f - -n production

# Update backup secret too
kubectl create secret generic jwt-signing-key-backup \
  --from-literal="$NEW_SECRET" \
  --dry-run=client -o yaml | kubectl apply -f -n production

# Restart all services
kubectl rollout restart deployment/auth-service -n production
kubectl rollout restart deployment/api -n production
kubectl rollout restart deployment/web -n production
```

**Option 3: Disable JWT Verification (Emergency Only)**
```bash
# ⚠️ EMERGENCY ONLY - This bypasses authentication!
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/disableAuth", "value": "true"}]'

# Restart services
kubectl rollout restart deployment/api -n production

# Monitor for abuse
kubectl logs -l app=api -n production -f

# IMPORTANT: This is a temporary measure, fix auth immediately!
```

#### If Token Validation Failing

**Option 1: Synchronize JWT Secrets**
```bash
# Get secret from auth service
AUTH_SECRET=$(kubectl get secret jwt-signing-key -n production -o jsonpath='{.data.key}')

# Update API service secret
kubectl patch secret jwt-signing-key -n production --type=json \
  -p='[{"op": "replace", "path": "/data/key", "value": "'$AUTH_SECRET'"}]'

# Restart API service
kubectl rollout restart deployment/api -n production
```

**Option 2: Disable Expiration Check (Temporary)**
```bash
# ⚠️ Temporary security risk - disable token expiration
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/disableTokenExpiry", "value": "true"}]'

# Restart API service
kubectl rollout restart deployment/api -n production

# IMPORTANT: Re-enable ASAP after fixing!
```

**Option 3: Use Alternative Auth Method**
```bash
# If multiple auth methods available, switch to backup
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/authMethod", "value": "oauth2"}]'

# Restart services
kubectl rollout restart deployment/api -n production
kubectl rollout restart deployment/web -n production
```

#### If Authorization Failures

**Option 1: Reload Permissions**
```bash
# Trigger permission reload
kubectl exec -it <auth-pod> -n production -- python /app/scripts/reload_permissions.py

# Or reload via API
curl -X POST 'https://api.partsfinder.com/admin/auth/reload-permissions' \
  -H 'Authorization: Bearer <admin-token>'
```

**Option 2: Grant Emergency Admin Access**
```bash
# Grant admin role to a specific user (for critical operations)
kubectl exec -it postgres-primary -- psql -c "
  INSERT INTO user_roles (user_id, role_id)
  VALUES (123, (SELECT id FROM roles WHERE name = 'admin'))
  ON CONFLICT DO NOTHING;
"

# Force permission reload
kubectl exec -it <auth-pod> -n production -- python /app/scripts/reload_permissions.py
```

**Option 3: Disable Authorization Checks (Emergency Only)**
```bash
# ⚠️ EMERGENCY ONLY - This bypasses all authorization!
kubectl patch configmap api-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/disableAuthZ", "value": "true"}]'

# Restart services
kubectl rollout restart deployment/api -n production

# Monitor all access
kubectl logs -l app=api -n production -f

# IMPORTANT: Re-enable ASAP!
```

#### If Session Issues

**Option 1: Clear Corrupted Sessions**
```bash
# Clear all sessions (users will need to re-authenticate)
kubectl exec -it redis-master -- redis-cli --scan --pattern "session:*" | \
  xargs redis-cli DEL

# Or clear specific user's sessions
kubectl exec -it redis-master -- redis-cli --scan --pattern "session:user123:*" | \
  xargs redis-cli DEL
```

**Option 2: Increase Session TTL**
```bash
# Update session TTL
kubectl patch configmap auth-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/sessionTTL", "value": "86400"}'

# Restart auth service
kubectl rollout restart deployment/auth-service -n production
```

**Option 3: Use Alternative Session Store**
```bash
# If Redis is having issues, use database for sessions
kubectl patch configmap auth-config -n production --type=json \
  -p='[{"op": "replace", "path": "/data/sessionStore", "value": "database"}]'

# Restart auth service
kubectl rollout restart deployment/auth-service -n production
```

### Permanent Fix (After Incident)

1. **Root Cause Analysis:**
   - Identify why auth/authorization failed
   - Document findings in RCA
   - Review security implications

2. **System Improvements:**
   - Add auth service monitoring
   - Implement secret rotation automation
   - Add auth performance monitoring
   - Implement circuit breakers

3. **Security Improvements:**
   - Implement automated secret rotation
   - Add key versioning support
   - Implement proper key synchronization
   - Add auth audit logging

4. **Infrastructure Improvements:**
   - Add auth service redundancy
   - Implement session store HA
   - Add auth service auto-scaling
   - Implement graceful degradation

5. **Documentation:**
   - Update this runbook with lessons learned
   - Document auth architecture
   - Create security response procedures
   - Update on-call training

---

## Verification

### Post-Mitigation Verification

**Step 1: Verify Auth Service Health**
```bash
# Check auth service health
curl -f https://api.partsfinder.com/health/auth

# Check auth service pods
kubectl get pods -l app=auth-service -n production
```

**Step 2: Verify Token Generation**
```bash
# Test login endpoint
curl -X POST 'https://api.partsfinder.com/auth/login' \
  -H 'Content-Type: application/json' \
  -d '{"email": "test@example.com", "password": "test"}'

# Should receive token on successful login
```

**Step 3: Verify Token Validation**
```bash
# Test protected endpoint with valid token
TOKEN="<valid-token>"
curl -X GET 'https://api.partsfinder.com/v1/customers' \
  -H "Authorization: Bearer $TOKEN"

# Should receive 200 OK
```

**Step 4: Verify Authorization**
```bash
# Test endpoints requiring specific permissions
TOKEN="<admin-token>"
curl -X GET 'https://api.partsfinder.com/admin/users' \
  -H "Authorization: Bearer $TOKEN"

# Admin should have access
```

**Step 5: Verify Sessions**
```bash
# Test session creation
curl -c cookies.txt -X POST 'https://api.partsfinder.com/auth/login' \
  -H 'Content-Type: application/json' \
  -d '{"email": "test@example.com", "password": "test"}'

# Use session
curl -b cookies.txt https://api.partsfinder.com/v1/customers

# Should work without needing token
```

---

## Security Considerations

### Emergency Mode Actions

If you must disable authentication or authorization as an emergency measure:

1. **Document the decision** - Record who, when, and why
2. **Alert security team immediately** - Security needs to know
3. **Monitor all access** - Enable detailed logging
4. **Limit duration** - Never leave disabled for > 1 hour without executive approval
5. **Communicate with customers** - If security posture changes

### Post-Incident Security Actions

1. **Rotate all secrets** - If secrets were compromised
2. **Audit access logs** - Check for unauthorized access during incident
3. **Revoke sessions** - Force all users to re-authenticate
4. **Notify users** - If passwords/tokens may have been exposed
5. **Compliance review** - Check if any regulatory impact

---

## Escalation

### When to Escalate

**Escalate immediately if:**
- Mitigation attempts not working after 15 minutes
- Security breach suspected or confirmed
- Emergency mode being considered
- No clear path to resolution

**Escalation path:**
1. Page backup on-call engineer
2. Page team lead (after 15 minutes)
3. Page Engineering Lead (after 30 minutes)
4. Page Security Team (immediately if breach suspected)
5. VP Engineering (if emergency mode needed)

---

## Related Information

**Related Runbooks:**
- [Application Server Failures](./03-application-server-failures.md)
- [Cache System Failures](./05-cache-system-failures.md)
- [Database Performance Issues](./08-database-performance-issues.md)

**Useful Commands:**
```bash
# Real-time auth logs
kubectl logs -l app=auth-service -n production -f

# Monitor auth errors
kubectl logs -l app=api -n production -f | grep -i "401\|403\|auth"

# Test auth health
curl -f https://api.partsfinder.com/health/auth

# Generate test token
curl -X POST 'https://api.partsfinder.com/auth/token' \
  -H 'Content-Type: application/json' \
  -d '{"username": "test", "password": "test"}'
```

**Monitoring Dashboards:**
- Authentication Service Overview
- Authorization Errors
- Session Management
- Auth Performance

---

## Runbook Version

**Version:** 1.0
**Last Updated:** 2024-01-15
**Last Reviewed By:** Kevin Lewis (Security Lead)
**Next Review Date:** 2024-04-15

---

## Important Notes

⚠️ **Security Critical:**
- Authentication/authorization issues are security-critical
- Never disable auth without security team approval
- Document any emergency security changes
- Audit all access after incident

⚠️ **Compliance:**
- Auth incidents may have regulatory implications
- Work with legal/compliance teams
- Maintain audit logs during incident
- Document all security decisions

⚠️ **Customer Impact:**
- Customers unable to access their accounts is high-impact
- Communicate proactively with customers
- Provide clear guidance
- Monitor for account takeover attempts
