# API Versioning Strategy

## Overview

Parts Finder uses Calendar Versioning (CalVer) for API versioning, providing clear communication about API lifecycle and breaking changes.

## Versioning Philosophy

### Calendar Versioning (CalVer)

We use `YYYY-MM-DD` format for API versions:
- **YYYY**: Full year
- **MM**: Zero-padded month
- **DD**: Zero-padded day

Example: `2024-01-15`

### Why CalVer?

1. **Clear Communication**: Immediate understanding of version age
2. **Predictable Sunset**: Easy to calculate support end dates
3. **Marketing Alignment**: Matches product release cycles
4. **Developer Experience**: No semantic interpretation needed

## Version Lifecycle

```
    Release            Sunset Warning        Sunset
      │                    │                   │
      ▼                    ▼                   ▼
      ├──────────────────────────────────────────►
      │                    │                   │
      │◄── 6 Months ──────►│                   │
      │◄─────────── 12 Months ─────────────────►│

   Active                Deprecated          Retired
   (Full Support)        (Warning Period)    (Disabled)
```

### Lifecycle Rules

| Stage | Duration | Characteristics |
|-------|----------|-----------------|
| **Active** | First 6 months | Full support, new features, bug fixes |
| **Deprecated** | 6 months | Security fixes only, sunset warnings |
| **Retired** | - | API version disabled, requests rejected |

## Current Versions

| Version | Status | Release Date | Sunset Date | Notes |
|---------|--------|--------------|-------------|-------|
| `2024-01-15` | Active | 2024-01-15 | 2025-01-15 | Current stable |
| `2023-06-01` | Deprecated | 2023-06-01 | 2024-06-01 | Migration period |
| `2023-01-01` | Retired | 2023-01-01 | 2024-01-01 | Disabled |

## Specifying API Version

### HTTP Header (Preferred)

```
X-API-Version: 2024-01-15
```

### URL Path (Alternative)

```
https://api.parts-finder.com/v2024-01-15/graphql
```

### Query Parameter (Legacy Support)

```
https://api.parts-finder.com/graphql?version=2024-01-15
```

### Default Version

If no version is specified, the current stable version is used. We strongly recommend always specifying a version for production applications.

```http
# Request without version header
GET /graphql

# Response includes version info
HTTP/1.1 200 OK
X-API-Version: 2024-01-15
X-API-Version-Status: active
Sunset: N/A
```

## Deprecation Headers

When using a deprecated version, the API returns warning headers:

```http
HTTP/1.1 200 OK
X-API-Version: 2023-06-01
X-API-Version-Status: deprecated
Deprecation: true
Sunset: Sun, 01 Jun 2024 00:00:00 GMT
Link: </docs/migration/2023-06-01-to-2024-01-15>; rel="migration"
Warning: 299 - "API version 2023-06-01 will be sunset on 2024-06-01"
```

### Header Reference

| Header | Description |
|--------|-------------|
| `X-API-Version` | Current API version being used |
| `X-API-Version-Status` | `active`, `deprecated`, or `retired` |
| `Deprecation` | `true` if version is deprecated |
| `Sunset` | RFC 7231 date when version will be disabled |
| `Link` | URL to migration guide |
| `Warning` | Human-readable deprecation notice |

## Breaking Changes Policy

### What Constitutes a Breaking Change

| Change Type | Breaking? | Example |
|-------------|-----------|---------|
| Removing a field | Yes | Removing `Part.legacyId` |
| Changing field type | Yes | `String` to `Int` |
| Making a field non-null | Yes | `String` to `String!` |
| Removing an enum value | Yes | Removing `OrderStatus.PENDING` |
| Changing error codes | Yes | `NOT_FOUND` to `RESOURCE_NOT_FOUND` |
| Adding a required argument | Yes | Adding required `region` parameter |
| Removing a query/mutation | Yes | Removing `legacySearch` query |
| Adding a field | No | Adding `Part.weight` |
| Adding an optional argument | No | Adding optional `includeInactive` |
| Adding a new enum value | No | Adding `OrderStatus.HOLD` |
| Adding a new query/mutation | No | Adding `bulkCreateParts` mutation |

### Breaking Change Process

1. **Announcement** (12 weeks before): Email and dashboard notification
2. **Preview Release** (8 weeks before): New version available for testing
3. **Migration Guide** (4 weeks before): Detailed migration documentation
4. **Deprecation** (0 weeks): Old version marked deprecated
5. **Sunset** (+6 months): Old version disabled

## Migration Guides

### Version 2023-06-01 to 2024-01-15

```markdown
# Migration Guide: 2023-06-01 to 2024-01-15

## Breaking Changes

### 1. Part.price Field Removed

The `price` field on `Part` has been replaced with `currentPrice`.

**Before:**
```graphql
query {
  parts {
    price {
      amount
      currency
    }
  }
}
```

**After:**
```graphql
query {
  parts {
    currentPrice {
      amount
      currency
      lastUpdated
    }
  }
}
```

### 2. Order Status Enum Changes

- `PENDING_REVIEW` → Use `PENDING`
- `PROCESSING` → Split into `CONFIRMED` and `PROCESSING`

### 3. Webhook Payload Structure

Event payload now wraps data in a `data` field:

**Before:**
```json
{
  "eventId": "evt_123",
  "eventType": "part.created",
  "partId": "part_456",
  "sku": "WIDGET-001"
}
```

**After:**
```json
{
  "eventId": "evt_123",
  "eventType": "part.created",
  "data": {
    "partId": "part_456",
    "sku": "WIDGET-001"
  }
}
```

## New Features

### 1. GraphQL Subscriptions
Real-time updates via WebSocket:
```graphql
subscription {
  partUpdated(partId: "part_123") {
    name
    price { amount }
  }
}
```

### 2. Bulk Operations
```graphql
mutation {
  bulkUpdateParts(ids: ["part_1", "part_2"], input: {
    price: 29.99
  }) {
    id
    price { amount }
  }
}
```

## SDK Updates

Update your SDK to the latest version:

```bash
# JavaScript
npm install @partsfinder/sdk@latest

# Python
pip install --upgrade partsfinder
```
```

## Implementation

### Express Middleware

```javascript
// middleware/apiVersion.js
const semver = require('semver');

const SUPPORTED_VERSIONS = ['2024-01-15', '2023-06-01'];
const DEPRECATED_VERSIONS = ['2023-06-01'];
const SUNSET_VERSIONS = {
  '2023-06-01': '2024-06-01'
};
const DEFAULT_VERSION = '2024-01-15';

function parseVersion(req) {
  // Check header first
  const headerVersion = req.headers['x-api-version'];
  if (headerVersion) {
    return headerVersion;
  }

  // Check URL path
  const pathMatch = req.path.match(/\/v([\d-]+)\//);
  if (pathMatch) {
    return pathMatch[1];
  }

  // Check query parameter
  if (req.query.version) {
    return req.query.version;
  }

  return DEFAULT_VERSION;
}

function isValidVersion(version) {
  return SUPPORTED_VERSIONS.includes(version);
}

function isDeprecated(version) {
  return DEPRECATED_VERSIONS.includes(version);
}

function getSunsetDate(version) {
  return SUNSET_VERSIONS[version] || null;
}

function apiVersionMiddleware(req, res, next) {
  const version = parseVersion(req);

  // Validate version
  if (!isValidVersion(version)) {
    return res.status(400).json({
      error: 'Invalid API version',
      code: 'INVALID_VERSION',
      validVersions: SUPPORTED_VERSIONS,
      currentVersion: DEFAULT_VERSION
    });
  }

  // Attach version to request
  req.apiVersion = version;

  // Add version headers to response
  res.setHeader('X-API-Version', version);

  if (isDeprecated(version)) {
    const sunsetDate = getSunsetDate(version);

    res.setHeader('X-API-Version-Status', 'deprecated');
    res.setHeader('Deprecation', 'true');
    res.setHeader('Sunset', new Date(sunsetDate).toUTCString());
    res.setHeader('Link', `</docs/migration>; rel="migration"`);
    res.setHeader('Warning', `299 - "API version ${version} will be sunset on ${sunsetDate}"`);
  } else {
    res.setHeader('X-API-Version-Status', 'active');
  }

  next();
}

module.exports = {
  apiVersionMiddleware,
  SUPPORTED_VERSIONS,
  DEFAULT_VERSION
};
```

### Version Router

```javascript
// routes/versionRouter.js
const express = require('express');

// Version-specific resolvers
const versions = {
  '2024-01-15': require('./v2024-01-15'),
  '2023-06-01': require('./v2023-06-01')
};

function createVersionRouter() {
  const router = express.Router();

  router.use((req, res, next) => {
    const version = req.apiVersion;
    const versionHandlers = versions[version];

    if (!versionHandlers) {
      return res.status(500).json({
        error: 'Version handler not found',
        code: 'INTERNAL_ERROR'
      });
    }

    // Attach version-specific handlers
    req.versionHandlers = versionHandlers;
    next();
  });

  return router;
}

module.exports = { createVersionRouter };
```

### GraphQL Schema Versioning

```javascript
// graphql/versionedSchema.js
const { makeExecutableSchema } = require('@graphql-tools/schema');

// Base schema (common across all versions)
const baseSchema = `
  scalar DateTime
  scalar JSON

  type Query {
    _empty: String
  }

  type Mutation {
    _empty: String
  }
`;

// Version-specific schemas
const schemas = {
  '2024-01-15': `
    ${baseSchema}

    type Part {
      id: ID!
      sku: String!
      name: String!
      currentPrice: Price!
      inventory: Inventory!
    }

    type Price {
      amount: Float!
      currency: String!
      lastUpdated: DateTime!
    }

    extend type Query {
      part(id: ID!): Part
      parts(first: Int): PartConnection
    }
  `,

  '2023-06-01': `
    ${baseSchema}

    type Part {
      id: ID!
      sku: String!
      name: String!
      price: Price! @deprecated(reason: "Use currentPrice")
      currentPrice: Price!
      inventory: Inventory!
    }

    type Price {
      amount: Float!
      currency: String!
    }

    extend type Query {
      part(id: ID!): Part
      parts(first: Int): PartConnection
      legacySearch(query: String!): [Part!]! @deprecated(reason: "Use searchParts")
    }
  `
};

function getSchemaForVersion(version) {
  return schemas[version] || schemas[DEFAULT_VERSION];
}

module.exports = { getSchemaForVersion, schemas };
```

## Communication Plan

### Pre-Release Notifications

| Timeline | Action | Audience |
|----------|--------|----------|
| 12 weeks | Announcement email | All developers |
| 10 weeks | Dashboard banner | Active API users |
| 8 weeks | Preview available | Beta testers |
| 6 weeks | Migration guide published | All developers |
| 4 weeks | Webinar / Office hours | All developers |
| 2 weeks | Final reminder | Users of deprecated version |
| Release | Version active, previous deprecated | All developers |

### Notification Channels

1. **Email**: Primary notification method
2. **Dashboard**: In-app notifications for organization admins
3. **Webhook**: Optional `api.version_deprecated` event
4. **Status Page**: https://status.parts-finder.com
5. **Developer Portal**: Migration guides and changelogs
6. **SDK Updates**: Deprecation warnings in SDK console output

### SDK Deprecation Warnings

```javascript
// SDK version check
const CURRENT_API_VERSION = '2024-01-15';

class PartsFinderClient {
  constructor(config) {
    this.config = config;

    // Warn if using deprecated API version
    if (config.apiVersion && config.apiVersion !== CURRENT_API_VERSION) {
      console.warn(
        `[PartsFinder SDK] You are using API version ${config.apiVersion}. ` +
        `The current version is ${CURRENT_API_VERSION}. ` +
        `See migration guide: https://developers.parts-finder.com/migration`
      );
    }
  }
}
```

## Monitoring & Analytics

### Version Usage Metrics

```javascript
// Track API version usage
async function trackVersionUsage(req, res, next) {
  const version = req.apiVersion;

  // Increment version counter
  await metrics.increment('api.requests', {
    version,
    status: isDeprecated(version) ? 'deprecated' : 'active',
    endpoint: req.path
  });

  // Track deprecated version usage for alerting
  if (isDeprecated(version)) {
    await metrics.increment('api.deprecated_usage', {
      version,
      organization: req.user.organizationId
    });
  }

  next();
}
```

### Alerts

| Alert | Trigger | Action |
|-------|---------|--------|
| Deprecated Version Usage | > 1000 req/day on deprecated version | Email affected organizations |
| Sunset Approaching | 30 days before sunset | Escalated notification |
| Zero Migration Progress | 14 days before sunset | Direct outreach |

## Best Practices for Developers

### 1. Always Specify Version

```javascript
// Good
const client = new PartsFinderClient({
  apiKey: 'your_key',
  apiVersion: '2024-01-15'  // Explicit version
});

// Risky - uses default which may change
const client = new PartsFinderClient({
  apiKey: 'your_key'
});
```

### 2. Handle Deprecation Warnings

```javascript
// Check for deprecation headers
const response = await fetch('/graphql', {
  headers: {
    'X-API-Version': '2023-06-01'
  }
});

if (response.headers.get('Deprecation')) {
  const sunset = response.headers.get('Sunset');
  console.warn(`API deprecated, sunset date: ${sunset}`);
  // Trigger migration workflow
}
```

### 3. Subscribe to Notifications

```bash
# Webhook subscription for version events
curl -X POST https://api.parts-finder.com/webhooks \
  -H "Authorization: Bearer $API_KEY" \
  -d '{
    "url": "https://your-app.com/webhooks",
    "eventTypes": ["api.version_deprecated", "api.version_sunset"]
  }'
```
