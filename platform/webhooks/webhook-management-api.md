# Webhook Management API

## Overview

The Webhook Management API provides CRUD operations for webhook subscriptions, delivery history retrieval, and webhook testing capabilities.

## API Endpoints

### Base URL

```
https://api.parts-finder.com/v1/webhooks
```

### Authentication

All endpoints require Bearer token authentication:

```
Authorization: Bearer {api_key}
```

### Event Types

Available webhook event types:

| Event Type | Description |
|------------|-------------|
| `part.created` | New part added to catalog |
| `part.updated` | Part details modified |
| `part.deleted` | Part removed from catalog |
| `part.price_changed` | Part price updated |
| `order.created` | New order placed |
| `order.status_changed` | Order status transition |
| `order.cancelled` | Order cancelled |
| `inventory.low_stock` | Inventory below reorder point |
| `inventory.restocked` | Inventory replenished |
| `supplier.updated` | Supplier information changed |

## Endpoints

### Create Webhook

```http
POST /v1/webhooks
Content-Type: application/json
Authorization: Bearer {api_key}
```

**Request Body:**

```json
{
  "url": "https://your-app.com/webhooks/parts-finder",
  "eventTypes": ["part.created", "order.created"],
  "description": "Main webhook endpoint",
  "metadata": {
    "environment": "production",
    "team": "engineering"
  }
}
```

**Response (201 Created):**

```json
{
  "id": "wh_abc123xyz",
  "url": "https://your-app.com/webhooks/parts-finder",
  "eventTypes": ["part.created", "order.created"],
  "secret": "whsec_abcdefghijklmnopqrstuvwxyz123456789",
  "status": "active",
  "description": "Main webhook endpoint",
  "metadata": {
    "environment": "production",
    "team": "engineering"
  },
  "createdAt": "2024-01-15T10:30:00Z"
}
```

**Important:** The `secret` is only returned on creation. Store it securely - it cannot be retrieved later.

### List Webhooks

```http
GET /v1/webhooks
Authorization: Bearer {api_key}
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `status` | string | Filter by status: `active`, `inactive`, `failing` |
| `eventType` | string | Filter by subscribed event type |
| `limit` | integer | Number of results (max 100, default 20) |
| `offset` | integer | Pagination offset |

**Response (200 OK):**

```json
{
  "webhooks": [
    {
      "id": "wh_abc123xyz",
      "url": "https://your-app.com/webhooks/parts-finder",
      "eventTypes": ["part.created", "order.created"],
      "status": "active",
      "description": "Main webhook endpoint",
      "successRate": 98.5,
      "totalDeliveries": 1523,
      "lastDeliveredAt": "2024-01-15T14:22:00Z",
      "createdAt": "2024-01-10T09:00:00Z"
    }
  ],
  "pagination": {
    "total": 1,
    "limit": 20,
    "offset": 0
  }
}
```

### Get Webhook Details

```http
GET /v1/webhooks/{id}
Authorization: Bearer {api_key}
```

**Response (200 OK):**

```json
{
  "id": "wh_abc123xyz",
  "url": "https://your-app.com/webhooks/parts-finder",
  "eventTypes": ["part.created", "order.created"],
  "status": "active",
  "description": "Main webhook endpoint",
  "metadata": {
    "environment": "production",
    "team": "engineering"
  },
  "successRate": 98.5,
  "totalDeliveries": 1523,
  "successfulDeliveries": 1500,
  "failedDeliveries": 23,
  "lastDeliveredAt": "2024-01-15T14:22:00Z",
  "createdAt": "2024-01-10T09:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

### Get Webhook Delivery History

```http
GET /v1/webhooks/{id}/deliveries
Authorization: Bearer {api_key}
```

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `status` | string | Filter by status: `delivered`, `failed`, `pending` |
| `eventType` | string | Filter by event type |
| `from` | datetime | Start date (ISO 8601) |
| `to` | datetime | End date (ISO 8601) |
| `limit` | integer | Number of results (max 100, default 20) |
| `offset` | integer | Pagination offset |

**Response (200 OK):**

```json
{
  "deliveries": [
    {
      "id": "del_123abc",
      "eventId": "evt_456def",
      "eventType": "part.created",
      "status": "delivered",
      "attempt": 1,
      "responseStatus": 200,
      "responseTime": 245,
      "createdAt": "2024-01-15T14:22:00Z",
      "completedAt": "2024-01-15T14:22:01Z"
    },
    {
      "id": "del_789ghi",
      "eventId": "evt_012jkl",
      "eventType": "order.created",
      "status": "failed",
      "attempt": 3,
      "error": "Request timeout",
      "createdAt": "2024-01-15T14:20:00Z",
      "completedAt": "2024-01-15T14:21:00Z"
    }
  ],
  "pagination": {
    "total": 1523,
    "limit": 20,
    "offset": 0
  }
}
```

### Get Delivery Details

```http
GET /v1/webhooks/{id}/deliveries/{deliveryId}
Authorization: Bearer {api_key}
```

**Response (200 OK):**

```json
{
  "id": "del_123abc",
  "eventId": "evt_456def",
  "eventType": "part.created",
  "status": "delivered",
  "attempt": 1,
  "request": {
    "method": "POST",
    "url": "https://your-app.com/webhooks/parts-finder",
    "headers": {
      "Content-Type": "application/json",
      "X-Webhook-Signature": "sha256=...",
      "X-Event-ID": "evt_456def"
    },
    "body": {
      "eventId": "evt_456def",
      "eventType": "part.created",
      "timestamp": 1705323720000,
      "data": {
        "partId": "part_789",
        "sku": "WIDGET-001",
        "name": "Premium Widget"
      }
    }
  },
  "response": {
    "status": 200,
    "headers": {
      "Content-Type": "application/json"
    },
    "body": "OK"
  },
  "responseTime": 245,
  "createdAt": "2024-01-15T14:22:00Z",
  "completedAt": "2024-01-15T14:22:01Z"
}
```

### Update Webhook

```http
PATCH /v1/webhooks/{id}
Content-Type: application/json
Authorization: Bearer {api_key}
```

**Request Body:**

```json
{
  "url": "https://new-endpoint.com/webhooks",
  "eventTypes": ["part.created", "part.updated", "order.created"],
  "description": "Updated webhook endpoint",
  "metadata": {
    "environment": "production",
    "team": "engineering",
    "version": "2.0"
  },
  "isActive": true
}
```

**Response (200 OK):**

```json
{
  "id": "wh_abc123xyz",
  "url": "https://new-endpoint.com/webhooks",
  "eventTypes": ["part.created", "part.updated", "order.created"],
  "status": "active",
  "description": "Updated webhook endpoint",
  "metadata": {
    "environment": "production",
    "team": "engineering",
    "version": "2.0"
  },
  "updatedAt": "2024-01-15T15:00:00Z"
}
```

### Delete Webhook

```http
DELETE /v1/webhooks/{id}
Authorization: Bearer {api_key}
```

**Response (204 No Content):**

No response body.

### Test Webhook

```http
POST /v1/webhooks/{id}/test
Content-Type: application/json
Authorization: Bearer {api_key}
```

**Request Body:**

```json
{
  "eventType": "part.created",
  "payload": {
    "test": true,
    "message": "This is a test event"
  }
}
```

If no request body is provided, a default test event will be sent.

**Response (200 OK):**

```json
{
  "success": true,
  "responseStatus": 200,
  "responseTime": 156,
  "responseBody": "OK",
  "timestamp": "2024-01-15T15:30:00Z"
}
```

**Failed Test Response (200 OK):**

```json
{
  "success": false,
  "error": "Request timeout",
  "responseStatus": null,
  "responseTime": 30000,
  "timestamp": "2024-01-15T15:30:00Z"
}
```

### Regenerate Secret

```http
POST /v1/webhooks/{id}/regenerate-secret
Authorization: Bearer {api_key}
```

**Response (200 OK):**

```json
{
  "id": "wh_abc123xyz",
  "secret": "whsec_newsecretabcdefghijklmnopqrstuvwxyz123456",
  "message": "Secret regenerated. Store this securely - it will not be shown again."
}
```

## Implementation

```javascript
// routes/webhooks.js
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { authenticate, requirePermission } = require('../middleware/auth');
const webhookService = require('../services/webhookService');
const webhookDeliveryService = require('../services/webhookDeliveryService');

// Validation helpers
const isValidUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const generateWebhookSecret = () => {
  const crypto = require('crypto');
  return 'whsec_' + crypto.randomBytes(32).toString('hex');
};

const VALID_EVENT_TYPES = [
  'part.created', 'part.updated', 'part.deleted',
  'order.created', 'order.updated', 'order.cancelled',
  'inventory.low_stock', 'inventory.restocked',
  'part.price_changed', 'supplier.updated'
];

// Create webhook
router.post('/', authenticate, async (req, res) => {
  try {
    const { url, eventTypes, description, metadata } = req.body;

    // Validate URL
    if (!url || !isValidUrl(url)) {
      return res.status(400).json({ error: 'Invalid or missing URL' });
    }

    // Validate HTTPS for production
    if (process.env.NODE_ENV === 'production' && !url.startsWith('https://')) {
      return res.status(400).json({ error: 'HTTPS required for production webhooks' });
    }

    // Validate event types
    if (!Array.isArray(eventTypes) || eventTypes.length === 0) {
      return res.status(400).json({ error: 'At least one event type is required' });
    }

    const invalidTypes = eventTypes.filter(type => !VALID_EVENT_TYPES.includes(type));
    if (invalidTypes.length > 0) {
      return res.status(400).json({
        error: 'Invalid event types',
        invalidTypes,
        validTypes: VALID_EVENT_TYPES
      });
    }

    // Create webhook with secret
    const secret = generateWebhookSecret();
    const webhook = await webhookService.create({
      id: `wh_${uuidv4().replace(/-/g, '')}`,
      organizationId: req.user.organizationId,
      url,
      eventTypes,
      description: description || null,
      metadata: metadata || {},
      secret,
      isActive: true,
      createdBy: req.user.id
    });

    res.status(201).json({
      id: webhook.id,
      url: webhook.url,
      eventTypes: webhook.eventTypes,
      secret: webhook.secret,
      status: webhook.isActive ? 'active' : 'inactive',
      description: webhook.description,
      metadata: webhook.metadata,
      createdAt: webhook.createdAt
    });
  } catch (error) {
    console.error('Error creating webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// List webhooks
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, eventType, limit = 20, offset = 0 } = req.query;

    const webhooks = await webhookService.list({
      organizationId: req.user.organizationId,
      status,
      eventType,
      limit: Math.min(parseInt(limit), 100),
      offset: parseInt(offset)
    });

    res.json({
      webhooks: webhooks.map(w => ({
        id: w.id,
        url: w.url,
        eventTypes: w.eventTypes,
        status: w.isActive ? 'active' : 'inactive',
        description: w.description,
        successRate: parseFloat(w.successRate) || 100,
        totalDeliveries: parseInt(w.totalDeliveries) || 0,
        lastDeliveredAt: w.lastDeliveredAt,
        createdAt: w.createdAt
      })),
      pagination: {
        total: webhooks.length,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Error listing webhooks:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get webhook details
router.get('/:id', authenticate, async (req, res) => {
  try {
    const webhook = await webhookService.getById(req.params.id);

    if (!webhook || webhook.organizationId !== req.user.organizationId) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    res.json({
      id: webhook.id,
      url: webhook.url,
      eventTypes: webhook.eventTypes,
      status: webhook.isActive ? 'active' : 'inactive',
      description: webhook.description,
      metadata: webhook.metadata,
      successRate: parseFloat(webhook.successRate) || 100,
      totalDeliveries: parseInt(webhook.totalDeliveries) || 0,
      successfulDeliveries: parseInt(webhook.successfulDeliveries) || 0,
      failedDeliveries: parseInt(webhook.failedDeliveries) || 0,
      lastDeliveredAt: webhook.lastDeliveredAt,
      createdAt: webhook.createdAt,
      updatedAt: webhook.updatedAt
    });
  } catch (error) {
    console.error('Error getting webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get delivery history
router.get('/:id/deliveries', authenticate, async (req, res) => {
  try {
    const webhook = await webhookService.getById(req.params.id);

    if (!webhook || webhook.organizationId !== req.user.organizationId) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    const { status, eventType, from, to, limit = 20, offset = 0 } = req.query;

    const deliveries = await webhookService.getDeliveries(req.params.id, {
      status,
      eventType,
      from,
      to,
      limit: Math.min(parseInt(limit), 100),
      offset: parseInt(offset)
    });

    res.json({
      deliveries: deliveries.map(d => ({
        id: d.id,
        eventId: d.eventId,
        eventType: d.eventType,
        status: d.status,
        attempt: d.attempt,
        responseStatus: d.responseStatus,
        responseTime: d.responseTime,
        error: d.error,
        createdAt: d.createdAt,
        completedAt: d.completedAt
      })),
      pagination: {
        total: deliveries.length,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Error getting deliveries:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update webhook
router.patch('/:id', authenticate, async (req, res) => {
  try {
    const updates = req.body;

    // Validate URL if provided
    if (updates.url && !isValidUrl(updates.url)) {
      return res.status(400).json({ error: 'Invalid URL' });
    }

    // Validate event types if provided
    if (updates.eventTypes) {
      const invalidTypes = updates.eventTypes.filter(
        type => !VALID_EVENT_TYPES.includes(type)
      );
      if (invalidTypes.length > 0) {
        return res.status(400).json({
          error: 'Invalid event types',
          invalidTypes
        });
      }
    }

    const webhook = await webhookService.update(req.params.id, {
      organizationId: req.user.organizationId,
      ...updates
    });

    res.json({
      id: webhook.id,
      url: webhook.url,
      eventTypes: webhook.eventTypes,
      status: webhook.isActive ? 'active' : 'inactive',
      description: webhook.description,
      metadata: webhook.metadata,
      updatedAt: webhook.updatedAt
    });
  } catch (error) {
    if (error.message === 'Webhook not found') {
      return res.status(404).json({ error: 'Webhook not found' });
    }
    console.error('Error updating webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete webhook
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await webhookService.delete(req.params.id, req.user.organizationId);
    res.status(204).send();
  } catch (error) {
    if (error.message === 'Webhook not found') {
      return res.status(404).json({ error: 'Webhook not found' });
    }
    console.error('Error deleting webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Test webhook
router.post('/:id/test', authenticate, async (req, res) => {
  try {
    const webhook = await webhookService.getById(req.params.id);

    if (!webhook || webhook.organizationId !== req.user.organizationId) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    // Build test event
    const testEvent = {
      eventId: `test-${uuidv4()}`,
      eventType: req.body.eventType || 'test.event',
      timestamp: Date.now(),
      payload: req.body.payload || { message: 'This is a test event' }
    };

    const result = await webhookDeliveryService.sendWebhook(webhook, testEvent);

    res.json({
      success: result.status === 'delivered',
      responseStatus: result.responseStatus,
      responseTime: result.responseTime,
      responseBody: result.responseBody,
      error: result.error,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error testing webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Regenerate secret
router.post('/:id/regenerate-secret', authenticate, async (req, res) => {
  try {
    const newSecret = generateWebhookSecret();
    const webhook = await webhookService.regenerateSecret(
      req.params.id,
      req.user.organizationId,
      newSecret
    );

    res.json({
      id: webhook.id,
      secret: webhook.secret,
      message: 'Secret regenerated. Store this securely - it will not be shown again.',
      updatedAt: webhook.updatedAt
    });
  } catch (error) {
    if (error.message === 'Webhook not found') {
      return res.status(404).json({ error: 'Webhook not found' });
    }
    console.error('Error regenerating secret:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
```

## Error Responses

### 400 Bad Request

```json
{
  "error": "Invalid URL",
  "code": "invalid_url"
}
```

### 401 Unauthorized

```json
{
  "error": "Unauthorized",
  "code": "unauthorized"
}
```

### 403 Forbidden

```json
{
  "error": "Insufficient permissions",
  "code": "forbidden"
}
```

### 404 Not Found

```json
{
  "error": "Webhook not found",
  "code": "not_found"
}
```

### 429 Too Many Requests

```json
{
  "error": "Rate limit exceeded",
  "code": "rate_limited",
  "retryAfter": 60
}
```

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| Create webhook | 10/minute |
| Test webhook | 5/minute per webhook |
| All other endpoints | 100/minute |

## Best Practices

1. **Use HTTPS**: Always use HTTPS endpoints for production webhooks
2. **Verify signatures**: Validate webhook signatures to ensure authenticity
3. **Respond quickly**: Return 2xx response within 30 seconds
4. **Handle retries**: Expect and handle duplicate events due to retries
5. **Monitor health**: Regularly check delivery success rates
6. **Rotate secrets**: Periodically regenerate webhook secrets
