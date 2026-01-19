# API Developer Guide

## Getting Started

### Authentication

All API requests require authentication using either an API key or JWT token.

#### API Key Authentication

Include your API key in the `X-API-Key` header:

```bash
curl -H "X-API-Key: pbf_live_your_api_key" \
  https://api.partsbusinessfinder.com/api/v1/search?q=brake+pads
```

Or use Bearer token format:

```bash
curl -H "Authorization: Bearer pbf_live_your_api_key" \
  https://api.partsbusinessfinder.com/api/v1/search?q=brake+pads
```

#### JWT Authentication

For user-authenticated requests:

```bash
curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIs..." \
  https://api.partsbusinessfinder.com/api/v1/search?q=brake+pads
```

## Rate Limits

### Understanding Rate Limits

Every API response includes rate limit headers:

```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 995
X-RateLimit-Reset: 2024-01-19T12:00:00.000Z
```

### Handling Rate Limits

When you exceed your rate limit, you'll receive a `429` response:

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded: 1000 requests per minute",
    "status": 429,
    "request_id": "req_abc123",
    "details": {
      "limit": 1000,
      "window": "1m",
      "retry_after": 45
    }
  }
}
```

**Best practices**:
1. Monitor `X-RateLimit-Remaining` header
2. Implement exponential backoff
3. Use `Retry-After` header value
4. Cache responses when possible

## Quota Management

### Monthly Quotas

Each tier has a monthly request quota:

```
X-Quota-Limit: 1000000
X-Quota-Used: 12345
X-Quota-Remaining: 987655
X-Quota-Reset: 2024-02-01T00:00:00.000Z
```

### Quota Exceeded

When you exceed your monthly quota:

```json
{
  "error": {
    "code": "QUOTA_EXCEEDED",
    "message": "Monthly quota exceeded: 1000000 requests per month",
    "status": 429,
    "request_id": "req_abc123",
    "details": {
      "limit": 1000000,
      "used": 1000001,
      "reset_at": "2024-02-01T00:00:00.000Z"
    }
  }
}
```

## API Versions

### Version 1 (Stable)

Base URL: `/api/v1/`

#### Search Endpoint

```bash
GET /api/v1/search

Query Parameters:
- q (required): Search query
- location: Filter by location
- radius: Search radius in km
- limit: Results per page (1-100, default: 10)

Example:
curl -H "X-API-Key: pbf_live_xxx" \
  "https://api.partsbusinessfinder.com/api/v1/search?q=oil+filter&location=New+York&radius=25&limit=20"

Response:
{
  "results": [
    {
      "id": "123",
      "name": "Auto Parts Plus",
      "location": "New York, NY",
      "distance": 5.2
    }
  ],
  "total": 42,
  "page": 1
}
```

#### Query Endpoint

```bash
GET /api/v1/query

Query Parameters:
- id (required): Item ID

Example:
curl -H "X-API-Key: pbf_live_xxx" \
  "https://api.partsbusinessfinder.com/api/v1/query?id=123"

Response:
{
  "id": "123",
  "name": "Oil Filter - Model XYZ",
  "available": true
}
```

#### Import Endpoint

```bash
POST /api/v1/import

Required Scope: write:parts

Body:
{
  "data": [
    {
      "part_number": "OF-123",
      "name": "Oil Filter",
      "price": 12.99
    }
  ]
}

Example:
curl -X POST \
  -H "X-API-Key: pbf_live_xxx" \
  -H "Content-Type: application/json" \
  -d '{"data": [...]}' \
  https://api.partsbusinessfinder.com/api/v1/import

Response:
{
  "imported": 150,
  "failed": 0
}
```

#### Export Endpoint

```bash
GET /api/v1/export

Required Scope: read:parts

Query Parameters:
- format: json or csv (default: json)

Example:
curl -H "X-API-Key: pbf_live_xxx" \
  "https://api.partsbusinessfinder.com/api/v1/export?format=csv"

Response:
{
  "data": [...],
  "format": "csv",
  "count": 1000
}
```

### Version 2 (Latest)

Base URL: `/api/v2/`

#### Search Endpoint (Enhanced)

```bash
GET /api/v2/search

Query Parameters:
- q (required): Search query
- location: Filter by location
- radius: Search radius in km
- limit: Results per page (1-100, default: 10)
- cursor: Pagination cursor

Example:
curl -H "X-API-Key: pbf_live_xxx" \
  "https://api.partsbusinessfinder.com/api/v2/search?q=oil+filter&limit=20"

Response:
{
  "data": [
    {
      "id": "123",
      "name": "Auto Parts Plus",
      "location": "New York, NY",
      "distance": 5.2,
      "score": 0.98
    }
  ],
  "meta": {
    "total": 42,
    "next_cursor": "eyJpZCI6MTIzfQ=="
  }
}
```

## Error Handling

### Standard Error Format

All errors follow this structure:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "status": 400,
    "request_id": "req_abc123",
    "details": {}
  }
}
```

### Common Error Codes

#### 400 Bad Request

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "status": 400,
    "request_id": "req_abc123",
    "details": {
      "validation": [
        {
          "instancePath": "/q",
          "message": "must have required property 'q'"
        }
      ]
    }
  }
}
```

#### 401 Unauthorized

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required",
    "status": 401,
    "request_id": "req_abc123"
  }
}
```

#### 403 Forbidden

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Missing required scopes: write:parts",
    "status": 403,
    "request_id": "req_abc123",
    "details": {
      "missing_scopes": ["write:parts"]
    }
  }
}
```

#### 404 Not Found

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Resource not found",
    "status": 404,
    "request_id": "req_abc123"
  }
}
```

#### 429 Rate Limit Exceeded

```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded: 1000 requests per minute",
    "status": 429,
    "request_id": "req_abc123",
    "details": {
      "limit": 1000,
      "window": "1m",
      "retry_after": 45
    }
  }
}
```

#### 500 Internal Error

```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "Internal server error",
    "status": 500,
    "request_id": "req_abc123"
  }
}
```

## Code Examples

### JavaScript/Node.js

```javascript
const API_KEY = 'pbf_live_your_api_key';
const BASE_URL = 'https://api.partsbusinessfinder.com';

async function searchParts(query, options = {}) {
  const params = new URLSearchParams({
    q: query,
    ...options
  });

  const response = await fetch(`${BASE_URL}/api/v1/search?${params}`, {
    headers: {
      'X-API-Key': API_KEY
    }
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error.message);
  }

  return response.json();
}

// Usage
try {
  const results = await searchParts('brake pads', {
    location: 'New York',
    radius: 25,
    limit: 10
  });
  console.log(results);
} catch (err) {
  console.error('Error:', err.message);
}
```

### Python

```python
import requests

API_KEY = 'pbf_live_your_api_key'
BASE_URL = 'https://api.partsbusinessfinder.com'

def search_parts(query, **kwargs):
    headers = {'X-API-Key': API_KEY}
    params = {'q': query, **kwargs}
    
    response = requests.get(
        f'{BASE_URL}/api/v1/search',
        headers=headers,
        params=params
    )
    
    response.raise_for_status()
    return response.json()

# Usage
try:
    results = search_parts(
        'brake pads',
        location='New York',
        radius=25,
        limit=10
    )
    print(results)
except requests.exceptions.HTTPError as err:
    print(f'Error: {err.response.json()}')
```

### cURL

```bash
#!/bin/bash

API_KEY="pbf_live_your_api_key"
BASE_URL="https://api.partsbusinessfinder.com"

# Search
curl -H "X-API-Key: $API_KEY" \
  "$BASE_URL/api/v1/search?q=brake+pads&location=New+York&radius=25"

# With error handling
response=$(curl -s -w "\n%{http_code}" \
  -H "X-API-Key: $API_KEY" \
  "$BASE_URL/api/v1/search?q=brake+pads")

http_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | sed '$d')

if [ "$http_code" -eq 200 ]; then
  echo "$body" | jq .
else
  echo "Error: $http_code"
  echo "$body" | jq .error
fi
```

## Best Practices

### 1. Rate Limit Management

```javascript
class APIClient {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.lastRequest = Date.now();
    this.requestsThisMinute = 0;
    this.rateLimit = 1000;
  }

  async request(url, options = {}) {
    // Check rate limit
    if (this.requestsThisMinute >= this.rateLimit) {
      await this.waitForReset();
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        'X-API-Key': this.apiKey,
        ...options.headers
      }
    });

    // Update rate limit from headers
    const remaining = response.headers.get('X-RateLimit-Remaining');
    this.requestsThisMinute = this.rateLimit - parseInt(remaining);

    // Handle 429
    if (response.status === 429) {
      const retryAfter = parseInt(response.headers.get('Retry-After'));
      await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
      return this.request(url, options);
    }

    return response;
  }

  async waitForReset() {
    const elapsed = Date.now() - this.lastRequest;
    const waitTime = 60000 - elapsed;
    if (waitTime > 0) {
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    this.requestsThisMinute = 0;
    this.lastRequest = Date.now();
  }
}
```

### 2. Error Handling

```javascript
class APIError extends Error {
  constructor(errorResponse, statusCode, requestId) {
    super(errorResponse.message);
    this.code = errorResponse.code;
    this.statusCode = statusCode;
    this.requestId = requestId;
    this.details = errorResponse.details;
  }
}

async function makeRequest(url, options) {
  try {
    const response = await fetch(url, options);
    const data = await response.json();

    if (!response.ok) {
      throw new APIError(
        data.error,
        response.status,
        data.error.request_id
      );
    }

    return data;
  } catch (err) {
    if (err instanceof APIError) {
      console.error(`API Error [${err.code}]: ${err.message}`);
      console.error(`Request ID: ${err.requestId}`);
      throw err;
    }
    // Network error
    console.error('Network error:', err);
    throw err;
  }
}
```

### 3. Caching

```javascript
class CachedAPIClient {
  constructor(apiKey, cacheTTL = 60000) {
    this.apiKey = apiKey;
    this.cache = new Map();
    this.cacheTTL = cacheTTL;
  }

  getCacheKey(url) {
    return url;
  }

  async get(url) {
    const cacheKey = this.getCacheKey(url);
    const cached = this.cache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.data;
    }

    const response = await fetch(url, {
      headers: { 'X-API-Key': this.apiKey }
    });

    const data = await response.json();

    this.cache.set(cacheKey, {
      data,
      timestamp: Date.now()
    });

    return data;
  }
}
```

## Support

- **Documentation**: https://api.partsbusinessfinder.com/docs
- **Email**: api@partsbusinessfinder.com
- **Status Page**: https://status.partsbusinessfinder.com
