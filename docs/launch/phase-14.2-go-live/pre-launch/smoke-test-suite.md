# Smoke Test Suite - Production Launch

**Test Environment**: Production
**Test Date**: _____________
**Tester**: _____________
**Test Duration**: Approximately 30 minutes

---

## Overview

This smoke test suite validates critical functionality in the production environment before launch. All tests must pass for launch authorization.

**Pass Criteria**: 100% of critical tests must pass
**Acceptable Failure**: 0 critical tests may fail

---

## Test Environment Setup

### Prerequisites
- [ ] VPN connected to production network
- [ ] Test user accounts created (do not use real customer data)
- [ ] API testing tool ready (Postman, curl, etc.)
- [ ] Browser with clean profile (no cache)
- [ ] Test payment cards ready (if testing payments)
- [ ] Monitoring dashboard open

### Test Data
```
Test User 1: smoketest+user1@company.com / Password: [See 1Password]
Test User 2: smoketest+user2@company.com / Password: [See 1Password]
Admin User: smoketest+admin@company.com / Password: [See 1Password]
API Key: [See 1Password vault "Launch 2024"]
```

---

## Critical Path Tests

### Test 1: Homepage & Basic Navigation
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Open browser and navigate to https://www.partsfinder.com
2. Verify page loads within 3 seconds
3. Verify logo and navigation menu visible
4. Click on "About" link
5. Verify "About" page loads correctly
6. Click on "Features" link
7. Verify "Features" page loads correctly
8. Return to homepage

**Expected Results**:
- [ ] Homepage loads successfully (HTTP 200)
- [ ] All assets load (no broken images/CSS)
- [ ] Navigation links work correctly
- [ ] Page load time <3 seconds
- [ ] No JavaScript errors in console

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 2: User Registration Flow
**Priority**: CRITICAL
**Estimated Time**: 3 minutes

**Steps**:
1. Navigate to https://www.partsfinder.com/register
2. Fill in registration form:
   - Email: smoketest+newuser@company.com
   - Password: TestPass123!
   - Confirm Password: TestPass123!
   - Accept Terms of Service
3. Click "Register" button
4. Verify registration success message
5. Check email for confirmation (if email verification required)
6. Click email confirmation link
7. Verify account activated

**Expected Results**:
- [ ] Registration form loads correctly
- [ ] Form validation works (try invalid email/password first)
- [ ] Registration completes successfully
- [ ] Confirmation email received within 2 minutes
- [ ] Email confirmation link works
- [ ] User redirected to dashboard/welcome page
- [ ] User session established (cookie set)

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 3: User Login Flow
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Log out from previous test (if logged in)
2. Navigate to https://www.partsfinder.com/login
3. Enter credentials:
   - Email: smoketest+user1@company.com
   - Password: [From 1Password]
4. Click "Login" button
5. Verify successful login
6. Verify user dashboard loads
7. Verify user name displayed in navigation

**Expected Results**:
- [ ] Login form loads correctly
- [ ] Invalid credentials show appropriate error
- [ ] Valid credentials allow successful login
- [ ] User redirected to dashboard
- [ ] Session cookie set correctly
- [ ] User information displayed correctly

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 4: Password Reset Flow
**Priority**: CRITICAL
**Estimated Time**: 3 minutes

**Steps**:
1. Log out (if logged in)
2. Navigate to https://www.partsfinder.com/forgot-password
3. Enter email: smoketest+user1@company.com
4. Click "Reset Password" button
5. Verify success message displayed
6. Check email for password reset link
7. Click reset link
8. Enter new password
9. Confirm password reset
10. Login with new password

**Expected Results**:
- [ ] Forgot password page loads correctly
- [ ] Reset email sent successfully
- [ ] Email received within 2 minutes
- [ ] Reset link works and not expired
- [ ] New password accepted
- [ ] Can login with new password
- [ ] Old password no longer works

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 5: Parts Search - Basic Search
**Priority**: CRITICAL
**Estimated Time**: 3 minutes

**Steps**:
1. Login as smoketest+user1@company.com
2. Navigate to search page
3. Enter search term: "brake pads"
4. Click "Search" button
5. Verify search results display
6. Check results are relevant
7. Click on a search result
8. Verify part details page loads

**Expected Results**:
- [ ] Search page loads correctly
- [ ] Search executes within 2 seconds
- [ ] Search results displayed (at least 1 result)
- [ ] Results are relevant to search term
- [ ] Pagination works (if applicable)
- [ ] Part details page loads correctly
- [ ] Images load correctly
- [ ] Price information displayed

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 6: Parts Search - Advanced Filters
**Priority**: HIGH
**Estimated Time**: 3 minutes

**Steps**:
1. From search results page (previous test)
2. Apply filter: Category = "Brakes"
3. Verify results update
4. Apply filter: Price range $50-$100
5. Verify results update
6. Apply filter: Brand = "OEM"
7. Verify results update
8. Clear all filters
9. Verify results reset

**Expected Results**:
- [ ] Filters apply correctly
- [ ] Results update without page reload (AJAX)
- [ ] Filter combinations work correctly
- [ ] Result count updates accurately
- [ ] Clear filters works correctly
- [ ] No JavaScript errors

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 7: Add to Cart & Cart Management
**Priority**: CRITICAL
**Estimated Time**: 3 minutes

**Steps**:
1. From part details page (previous test)
2. Select quantity: 2
3. Click "Add to Cart" button
4. Verify success message
5. Navigate to cart page
6. Verify item in cart with correct quantity
7. Update quantity to 3
8. Verify cart updates
9. Remove item from cart
10. Verify cart empty

**Expected Results**:
- [ ] Add to cart works correctly
- [ ] Success message displayed
- [ ] Cart badge updates (item count)
- [ ] Cart page displays items correctly
- [ ] Quantity update works
- [ ] Price calculations correct
- [ ] Remove item works
- [ ] Empty cart message displayed

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 8: Checkout Flow (Without Payment)
**Priority**: CRITICAL
**Estimated Time**: 4 minutes

**Steps**:
1. Add item to cart (from previous tests)
2. Navigate to cart
3. Click "Proceed to Checkout"
4. Verify checkout page loads
5. Fill in shipping address:
   - Name: Test User
   - Address: 123 Test St
   - City: Test City
   - State: CA
   - ZIP: 12345
   - Phone: 555-1234
6. Select shipping method
7. Verify order summary displays correctly
8. Verify total calculation correct
9. Stop before payment (do not complete order)

**Expected Results**:
- [ ] Checkout page loads correctly
- [ ] Address form validation works
- [ ] Shipping methods display
- [ ] Order summary correct
- [ ] Tax calculated correctly (if applicable)
- [ ] Shipping cost calculated correctly
- [ ] Total calculation correct
- [ ] No errors in checkout process

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 9: User Profile Management
**Priority**: HIGH
**Estimated Time**: 3 minutes

**Steps**:
1. Login as smoketest+user1@company.com
2. Navigate to user profile page
3. Update profile information:
   - Name: Test User Updated
   - Phone: 555-9999
4. Click "Save" button
5. Verify success message
6. Refresh page
7. Verify changes persisted
8. Update email preferences
9. Verify preferences saved

**Expected Results**:
- [ ] Profile page loads correctly
- [ ] Profile information displayed
- [ ] Update form works correctly
- [ ] Changes save successfully
- [ ] Changes persist after refresh
- [ ] Email preferences update correctly
- [ ] No errors during update

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 10: Admin Dashboard Access
**Priority**: HIGH
**Estimated Time**: 2 minutes

**Steps**:
1. Logout from user account
2. Login as admin: smoketest+admin@company.com
3. Navigate to admin dashboard
4. Verify admin panel loads
5. Verify user list accessible
6. Verify parts management accessible
7. Verify reports accessible
8. Verify no unauthorized access errors

**Expected Results**:
- [ ] Admin login works
- [ ] Admin dashboard loads
- [ ] All admin sections accessible
- [ ] Data displays correctly
- [ ] No permission errors
- [ ] Admin UI responsive

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

## API Tests

### Test 11: API Health Check
**Priority**: CRITICAL
**Estimated Time**: 1 minute

**Steps**:
1. Send GET request to: https://api.partsfinder.com/health
2. Verify response

**Expected Results**:
```json
HTTP/1.1 200 OK
{
  "status": "healthy",
  "timestamp": "2024-01-24T10:00:00Z",
  "version": "1.0.0"
}
```

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 12: API Authentication
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Send POST request to: https://api.partsfinder.com/v1/auth/login
2. Body:
```json
{
  "email": "smoketest+user1@company.com",
  "password": "[from 1Password]"
}
```
3. Verify response includes JWT token
4. Use token for authenticated request to: /v1/user/profile
5. Verify profile data returned

**Expected Results**:
- [ ] Login returns 200 OK
- [ ] JWT token included in response
- [ ] Token valid (not expired)
- [ ] Authenticated request works
- [ ] Profile data correct

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 13: API Rate Limiting
**Priority**: HIGH
**Estimated Time**: 2 minutes

**Steps**:
1. Send 100 rapid requests to: https://api.partsfinder.com/v1/parts/search?q=test
2. Verify rate limit enforced
3. Verify rate limit headers returned

**Expected Results**:
- [ ] Requests succeed initially
- [ ] Rate limit triggered after threshold
- [ ] HTTP 429 returned when rate limited
- [ ] Rate limit headers present:
  - X-RateLimit-Limit
  - X-RateLimit-Remaining
  - X-RateLimit-Reset
- [ ] Error message clear and helpful

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 14: API Error Handling
**Priority**: HIGH
**Estimated Time**: 2 minutes

**Steps**:
1. Send request with invalid endpoint: /v1/invalid/endpoint
2. Send request with invalid JSON
3. Send request with missing required field
4. Send request without authentication (when required)

**Expected Results**:
- [ ] 404 returned for invalid endpoint
- [ ] 400 returned for invalid JSON
- [ ] 400 returned for missing fields
- [ ] 401 returned for unauthorized
- [ ] Error responses include helpful messages
- [ ] Error format consistent

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

## Performance Tests

### Test 15: Page Load Performance
**Priority**: HIGH
**Estimated Time**: 3 minutes

**Steps**:
1. Open browser DevTools (Network tab)
2. Clear cache
3. Load homepage: https://www.partsfinder.com
4. Measure load time
5. Load search page
6. Measure load time
7. Load part details page
8. Measure load time

**Expected Results**:
- [ ] Homepage loads in <3 seconds
- [ ] Search page loads in <3 seconds
- [ ] Part details loads in <3 seconds
- [ ] First contentful paint <1.5 seconds
- [ ] Time to interactive <3.5 seconds
- [ ] No 404 errors for assets
- [ ] CDN serving static assets

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 16: API Response Time
**Priority**: HIGH
**Estimated Time**: 2 minutes

**Steps**:
1. Measure response time for 10 API requests:
   - GET /v1/parts/search?q=brake
2. Calculate average response time

**Expected Results**:
- [ ] Average response time <200ms
- [ ] p95 response time <500ms
- [ ] p99 response time <1000ms
- [ ] No request timeouts
- [ ] All responses return 200 OK

**Result**: [ ] PASS / [ ] FAIL

**Average Response Time**: _______ ms

**Notes**: _____________________________________________

---

## Database Tests

### Test 17: Database Connectivity
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Verify application can read from database (search parts)
2. Verify application can write to database (create user)
3. Verify application can update database (update profile)
4. Verify application can delete from database (delete cart item)

**Expected Results**:
- [ ] Read operations work correctly
- [ ] Write operations work correctly
- [ ] Update operations work correctly
- [ ] Delete operations work correctly
- [ ] No database connection errors
- [ ] No timeout errors

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 18: Database Replication
**Priority**: HIGH
**Estimated Time**: 2 minutes

**Steps**:
1. Create new user (writes to primary)
2. Wait 5 seconds
3. Search for user (reads from replica)
4. Verify user found

**Expected Results**:
- [ ] Data written to primary
- [ ] Data replicated to replica within 5 seconds
- [ ] Read from replica successful
- [ ] Replication lag <1 second

**Result**: [ ] PASS / [ ] FAIL

**Replication Lag**: _______ ms

**Notes**: _____________________________________________

---

## Integration Tests

### Test 19: Email Delivery
**Priority**: CRITICAL
**Estimated Time**: 3 minutes

**Steps**:
1. Trigger password reset email
2. Verify email received within 2 minutes
3. Verify email formatting correct
4. Verify links in email work
5. Verify sender address correct

**Expected Results**:
- [ ] Email received within 2 minutes
- [ ] Email not marked as spam
- [ ] Email formatting correct (HTML + plain text)
- [ ] Links work correctly
- [ ] Sender address correct
- [ ] Unsubscribe link present (if applicable)

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 20: Search Service (Elasticsearch)
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Perform search query: "brake pads"
2. Verify results returned
3. Verify results ranked appropriately
4. Perform search with typo: "brakke padds"
5. Verify fuzzy matching works

**Expected Results**:
- [ ] Search returns results
- [ ] Results relevant to query
- [ ] Results ranked by relevance
- [ ] Fuzzy matching works for typos
- [ ] Search completes in <500ms
- [ ] Facets/filters available

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

## Security Tests

### Test 21: HTTPS & SSL/TLS
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Navigate to http://www.partsfinder.com (HTTP)
2. Verify redirect to HTTPS
3. Check SSL certificate validity
4. Verify certificate not expiring soon (>30 days)
5. Test security headers present

**Expected Results**:
- [ ] HTTP redirects to HTTPS
- [ ] SSL certificate valid
- [ ] Certificate not expiring soon (>30 days)
- [ ] Security headers present:
  - Strict-Transport-Security
  - X-Content-Type-Options
  - X-Frame-Options
  - Content-Security-Policy

**Result**: [ ] PASS / [ ] FAIL

**Certificate Expiry Date**: _____________

**Notes**: _____________________________________________

---

### Test 22: SQL Injection Protection
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Attempt SQL injection in search: `' OR '1'='1`
2. Attempt SQL injection in login: `' OR '1'='1' --`
3. Verify application handles malicious input safely

**Expected Results**:
- [ ] No SQL injection vulnerability
- [ ] Malicious input rejected or sanitized
- [ ] No database error messages exposed
- [ ] Application remains stable

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 23: XSS Protection
**Priority**: HIGH
**Estimated Time**: 2 minutes

**Steps**:
1. Attempt XSS in search: `<script>alert('XSS')</script>`
2. Attempt XSS in profile name: `<img src=x onerror=alert('XSS')>`
3. Verify input sanitized

**Expected Results**:
- [ ] No XSS vulnerability
- [ ] Script tags escaped/removed
- [ ] Alert does not execute
- [ ] Output properly encoded

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

## Monitoring & Alerting Tests

### Test 24: Monitoring Dashboard
**Priority**: CRITICAL
**Estimated Time**: 2 minutes

**Steps**:
1. Open monitoring dashboard
2. Verify real-time metrics updating
3. Verify all services showing "healthy"
4. Verify no active alerts

**Expected Results**:
- [ ] Dashboard accessible
- [ ] Metrics updating in real-time
- [ ] All services healthy
- [ ] No critical alerts
- [ ] Historical data visible

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

### Test 25: Alert Triggering
**Priority**: HIGH
**Estimated Time**: 3 minutes

**Steps**:
1. Trigger test alert (via monitoring tool)
2. Verify alert received in Slack
3. Verify alert received via PagerDuty (on-call)
4. Verify alert email received
5. Acknowledge alert
6. Verify alert acknowledgement reflected

**Expected Results**:
- [ ] Alert triggered successfully
- [ ] Slack notification received
- [ ] PagerDuty notification received
- [ ] Email notification received
- [ ] Alert acknowledgement works
- [ ] Alert cleared after resolution

**Result**: [ ] PASS / [ ] FAIL

**Notes**: _____________________________________________

---

## Test Summary

### Results Overview
- **Total Tests**: 25
- **Critical Tests**: _____ / _____ PASSED
- **High Priority Tests**: _____ / _____ PASSED
- **Medium Priority Tests**: _____ / _____ PASSED
- **Overall Pass Rate**: _____%

### Critical Failures
List any critical test failures:
1. _____________________________________________
2. _____________________________________________
3. _____________________________________________

### Blockers for Launch
- [ ] No critical test failures
- [ ] All security tests passed
- [ ] All authentication tests passed
- [ ] All core workflow tests passed

### Go/No-Go Recommendation

**Recommendation**: [ ] GO / [ ] NO-GO

**Justification**:
_________________________________________________________________
_________________________________________________________________
_________________________________________________________________

### Sign-Off

**Tested By**: _____________ **Date**: _____________ **Time**: _____________
**Reviewed By**: _____________ **Date**: _____________ **Time**: _____________
**Approved By**: _____________ **Date**: _____________ **Time**: _____________

---

**Document Version**: 1.0
**Last Updated**: 2024-01-24
