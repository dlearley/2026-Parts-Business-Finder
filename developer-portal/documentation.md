# Developer Portal Documentation

## Overview

The Developer Portal provides comprehensive documentation, interactive tools, and SDK resources for integrating with the Parts Finder API.

## Documentation Structure

### Getting Started Guide

```markdown
# Getting Started with Parts Finder API

## Quick Start (5 minutes)

### 1. Create an Account

Sign up for a Parts Finder account at [https://parts-finder.com/signup](https://parts-finder.com/signup).

### 2. Generate an API Key

1. Log in to your dashboard
2. Navigate to **Settings > API Keys**
3. Click **Create New Key**
4. Copy your API key (shown only once)

### 3. Make Your First Request

#### cURL

```bash
curl -X POST https://api.parts-finder.com/graphql \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { parts(first: 5) { edges { node { id name sku } } } }"
  }'
```

#### JavaScript

```javascript
import { PartsFinderClient } from '@partsfinder/sdk';

const client = new PartsFinderClient({
  apiKey: 'YOUR_API_KEY'
});

const parts = await client.parts.list({ first: 5 });
console.log(parts);
```

#### Python

```python
from partsfinder import Client

client = Client(api_key='YOUR_API_KEY')
parts = client.parts.list(first=5)
print(parts)
```

### 4. Set Up Webhooks (Optional)

Configure webhooks to receive real-time updates:

```bash
curl -X POST https://api.parts-finder.com/webhooks \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://your-app.com/webhooks/parts-finder",
    "eventTypes": ["part.created", "order.created"]
  }'
```

### 5. Explore the API

Use our [GraphQL Explorer](https://developers.parts-finder.com/explorer) to try queries interactively.

## Next Steps

- Read the [full API documentation](/docs/api-reference)
- Download an [SDK](/docs/sdks) for your language
- Learn about [authentication](/docs/authentication)
- Set up [webhooks](/docs/webhooks)
```

## API Reference

### GraphQL Schema Documentation

```markdown
# GraphQL API Reference

## Schema Overview

The Parts Finder GraphQL API provides a flexible, type-safe interface for accessing all platform functionality.

### Endpoint

```
https://api.parts-finder.com/graphql
```

### Authentication

All requests must include an Authorization header:

```
Authorization: Bearer {your_api_key}
```

## Core Types

### Part

The central entity in Parts Finder representing a catalog item.

```graphql
type Part {
  id: ID!
  sku: String!
  name: String!
  description: String
  category: Category
  supplier: Supplier
  price: Price!
  inventory: Inventory!
  compatibility: [Compatibility!]!
  documents: [Document!]!
  attributes: [Attribute!]!
  isActive: Boolean!
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

#### Fields

| Field | Type | Description |
|-------|------|-------------|
| `id` | ID! | Unique identifier (Relay global ID) |
| `sku` | String! | Stock keeping unit |
| `name` | String! | Part name |
| `description` | String | Detailed description |
| `category` | Category | Product category |
| `supplier` | Supplier | Part supplier |
| `price` | Price! | Current pricing |
| `inventory` | Inventory! | Stock information |

### Order

Represents a customer purchase order.

```graphql
type Order {
  id: ID!
  orderNumber: String!
  customer: Customer!
  items: [OrderItem!]!
  status: OrderStatus!
  total: Money!
  shippingAddress: Address!
  createdAt: DateTime!
}
```

## Queries

### parts

Retrieve a paginated list of parts.

```graphql
query Parts($first: Int, $after: String, $filter: PartFilter) {
  parts(first: $first, after: $after, filter: $filter) {
    edges {
      node {
        id
        sku
        name
        price {
          amount
          currency
        }
        inventory {
          available
        }
      }
      cursor
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      startCursor
      endCursor
    }
    totalCount
  }
}
```

#### Arguments

| Argument | Type | Description |
|----------|------|-------------|
| `first` | Int | Number of items to fetch (max 100) |
| `after` | String | Cursor for pagination |
| `filter` | PartFilter | Filter criteria |

#### Variables

```json
{
  "first": 20,
  "filter": {
    "inStock": true,
    "categoryId": "cat_123"
  }
}
```

## Mutations

### createPart

Create a new part in the catalog.

```graphql
mutation CreatePart($input: CreatePartInput!) {
  createPart(input: $input) {
    id
    sku
    name
    price {
      amount
    }
  }
}
```

#### Input

```json
{
  "input": {
    "sku": "WIDGET-001",
    "name": "Premium Widget",
    "description": "A high-quality widget",
    "categoryId": "cat_123",
    "price": 29.99,
    "currency": "USD",
    "initialQuantity": 100
  }
}
```

## Subscriptions

### partUpdated

Subscribe to real-time part updates.

```graphql
subscription PartUpdated($partId: ID) {
  partUpdated(partId: $partId) {
    id
    name
    price {
      amount
    }
    inventory {
      available
    }
  }
}
```

## Error Handling

### GraphQL Errors

```json
{
  "data": null,
  "errors": [
    {
      "message": "Part not found",
      "locations": [{ "line": 2, "column": 3 }],
      "path": ["part"],
      "extensions": {
        "code": "NOT_FOUND",
        "partId": "part_123"
      }
    }
  ]
}
```

### HTTP Status Codes

| Status | Description |
|--------|-------------|
| 200 | Successful query/mutation |
| 400 | Bad request (invalid GraphQL) |
| 401 | Unauthorized (invalid API key) |
| 403 | Forbidden (insufficient permissions) |
| 429 | Rate limit exceeded |

## Rate Limits

| Operation | Limit |
|-----------|-------|
| Query | 1000/hour |
| Mutation | 500/hour |
| Subscription | 10 concurrent |
```

## Webhook Documentation

```markdown
# Webhooks

## Overview

Webhooks provide real-time notifications when events occur in your Parts Finder account. Instead of polling for changes, we'll send HTTP POST requests to your endpoint.

## Quick Start

### 1. Create a Webhook Endpoint

Create an HTTPS endpoint on your server that accepts POST requests:

```javascript
// Express.js example
const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;

function verifySignature(payload, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature.replace('sha256=', '')),
    Buffer.from(expected)
  );
}

app.post('/webhooks/parts-finder', (req, res) => {
  const signature = req.headers['x-webhook-signature'];

  if (!verifySignature(req.body, signature, WEBHOOK_SECRET)) {
    return res.status(401).send('Invalid signature');
  }

  const event = req.body;

  switch (event.eventType) {
    case 'part.created':
      handlePartCreated(event.data);
      break;
    case 'order.created':
      handleOrderCreated(event.data);
      break;
    // ... handle other events
  }

  res.status(200).send('OK');
});
```

### 2. Register Your Webhook

```bash
curl -X POST https://api.parts-finder.com/webhooks \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://your-app.com/webhooks/parts-finder",
    "eventTypes": ["part.created", "order.created"],
    "description": "Production webhook"
  }'
```

### 3. Store the Secret

Save the secret returned on creation - you'll need it to verify signatures:

```json
{
  "id": "wh_abc123xyz",
  "secret": "whsec_abcdefghijklmnopqrstuvwxyz123456789"
}
```

## Event Types

### part.created

Triggered when a new part is added to the catalog.

```json
{
  "eventId": "evt_abc123",
  "eventType": "part.created",
  "timestamp": 1705323720000,
  "data": {
    "partId": "part_789",
    "sku": "WIDGET-001",
    "name": "Premium Widget",
    "categoryId": "cat_456",
    "supplierId": "sup_789",
    "createdBy": "user_123"
  }
}
```

### part.updated

Triggered when a part's details are modified.

```json
{
  "eventId": "evt_def456",
  "eventType": "part.updated",
  "timestamp": 1705323800000,
  "data": {
    "partId": "part_789",
    "sku": "WIDGET-001",
    "changes": [
      {
        "field": "price",
        "oldValue": "19.99",
        "newValue": "24.99"
      }
    ],
    "updatedBy": "user_456"
  }
}
```

### order.created

Triggered when a new order is placed.

```json
{
  "eventId": "evt_ghi789",
  "eventType": "order.created",
  "timestamp": 1705324000000,
  "data": {
    "orderId": "ord_abc123",
    "orderNumber": "ORD-2024-001",
    "customerId": "cust_456",
    "totalAmount": 149.99,
    "currency": "USD",
    "status": "PENDING",
    "itemCount": 3
  }
}
```

### inventory.low_stock

Triggered when inventory falls below the reorder point.

```json
{
  "eventId": "evt_jkl012",
  "eventType": "inventory.low_stock",
  "timestamp": 1705325000000,
  "data": {
    "partId": "part_789",
    "sku": "WIDGET-001",
    "currentStock": 5,
    "reorderPoint": 10,
    "reorderQuantity": 50,
    "location": "Warehouse A"
  }
}
```

## Headers

All webhook requests include the following headers:

| Header | Description |
|--------|-------------|
| `Content-Type` | Always `application/json` |
| `X-Webhook-Signature` | HMAC-SHA256 signature for verification |
| `X-Webhook-ID` | Unique identifier for the webhook |
| `X-Event-ID` | Unique identifier for this event |
| `X-Event-Type` | Type of event being delivered |
| `X-Attempt` | Delivery attempt number (1-5) |
| `User-Agent` | `PartsFinder-Webhook/1.0` |

## Retry Policy

If your endpoint doesn't respond with a 2xx status code, we'll retry:

| Attempt | Delay |
|---------|-------|
| 1 | Immediate |
| 2 | 1 minute |
| 3 | 5 minutes |
| 4 | 15 minutes |
| 5 | 1 hour |

After 5 failed attempts, the event is moved to the dead letter queue.

## Best Practices

1. **Respond quickly**: Return a 2xx response within 30 seconds
2. **Process asynchronously**: Queue events for background processing
3. **Handle duplicates**: Events may be delivered multiple times - use `eventId` for deduplication
4. **Verify signatures**: Always validate the webhook signature
5. **Use HTTPS**: Only accept webhooks over HTTPS in production
6. **Monitor health**: Check the delivery success rate in your dashboard
```

## Code Examples

### Multi-Language Examples

```markdown
# Code Examples

## JavaScript/TypeScript

### Installation

```bash
npm install @partsfinder/sdk
```

### Usage

```typescript
import { PartsFinderClient } from '@partsfinder/sdk';

const client = new PartsFinderClient({
  apiKey: process.env.PARTS_FINDER_API_KEY,
  endpoint: 'https://api.parts-finder.com/graphql'
});

// List parts
const parts = await client.parts.list({
  first: 20,
  filter: { inStock: true }
});

// Get a specific part
const part = await client.parts.get('part_123');

// Create an order
const order = await client.orders.create({
  customerId: 'cust_456',
  items: [
    { partId: 'part_123', quantity: 5 }
  ],
  shippingAddress: {
    street: '123 Main St',
    city: 'Anytown',
    state: 'CA',
    postalCode: '12345',
    country: 'US'
  }
});

// Subscribe to real-time updates
const subscription = client.parts.onUpdated('part_123', (part) => {
  console.log('Part updated:', part);
});
```

## Python

### Installation

```bash
pip install partsfinder
```

### Usage

```python
from partsfinder import Client

client = Client(
    api_key="your_api_key",
    endpoint="https://api.parts-finder.com/graphql"
)

# List parts
parts = client.parts.list(
    first=20,
    filter={"in_stock": True}
)

# Get a specific part
part = client.parts.get("part_123")

# Create an order
order = client.orders.create(
    customer_id="cust_456",
    items=[
        {"part_id": "part_123", "quantity": 5}
    ],
    shipping_address={
        "street": "123 Main St",
        "city": "Anytown",
        "state": "CA",
        "postal_code": "12345",
        "country": "US"
    }
)

# Subscribe to real-time updates
for update in client.parts.subscribe_updates("part_123"):
    print(f"Part updated: {update}")
```

## cURL

### Authentication

All requests require an Authorization header:

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  https://api.parts-finder.com/graphql
```

### Query Parts

```bash
curl -X POST https://api.parts-finder.com/graphql \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query ListParts($first: Int) { parts(first: $first) { edges { node { id sku name price { amount } } } } }",
    "variables": { "first": 10 }
  }'
```

### Create Part

```bash
curl -X POST https://api.parts-finder.com/graphql \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation CreatePart($input: CreatePartInput!) { createPart(input: $input) { id sku name } }",
    "variables": {
      "input": {
        "sku": "WIDGET-001",
        "name": "Premium Widget",
        "price": 29.99
      }
    }
  }'
```

## Go

### Installation

```bash
go get github.com/partsfinder/partsfinder-go
```

### Usage

```go
package main

import (
    "context"
    "log"
    "github.com/partsfinder/partsfinder-go"
)

func main() {
    client, err := partsfinder.NewClient("your_api_key")
    if err != nil {
        log.Fatal(err)
    }

    ctx := context.Background()

    // List parts
    parts, err := client.Parts.List(ctx, &partsfinder.ListPartsInput{
        First: 20,
        Filter: &partsfinder.PartFilter{
            InStock: true,
        },
    })
    if err != nil {
        log.Fatal(err)
    }

    for _, part := range parts.Edges {
        log.Printf("Part: %s - %s", part.Node.SKU, part.Node.Name)
    }
}
```

## Ruby

### Installation

```bash
gem install partsfinder
```

### Usage

```ruby
require 'partsfinder'

client = Partsfinder::Client.new(
  api_key: 'your_api_key',
  endpoint: 'https://api.parts-finder.com/graphql'
)

# List parts
parts = client.parts.list(
  first: 20,
  filter: { in_stock: true }
)

parts.each do |part|
  puts "#{part.sku}: #{part.name}"
end

# Create order
order = client.orders.create(
  customer_id: 'cust_456',
  items: [
    { part_id: 'part_123', quantity: 5 }
  ]
)

puts "Created order: #{order.order_number}"
```

## PHP

### Installation

```bash
composer require partsfinder/sdk
```

### Usage

```php
<?php
require_once 'vendor/autoload.php';

use PartsFinder\Client;

$client = new Client([
    'api_key' => 'your_api_key',
    'endpoint' => 'https://api.parts-finder.com/graphql'
]);

// List parts
$parts = $client->parts()->list([
    'first' => 20,
    'filter' => ['inStock' => true]
]);

foreach ($parts['edges'] as $edge) {
    $part = $edge['node'];
    echo "{$part['sku']}: {$part['name']}\n";
}

// Create order
$order = $client->orders()->create([
    'customerId' => 'cust_456',
    'items' => [
        ['partId' => 'part_123', 'quantity' => 5]
    ]
]);

echo "Created order: {$order['orderNumber']}\n";
```
```

## Error Reference

```markdown
# Error Codes

## HTTP Status Codes

| Code | Description | Resolution |
|------|-------------|------------|
| 200 | OK | Request successful |
| 400 | Bad Request | Check request format and parameters |
| 401 | Unauthorized | Invalid or missing API key |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource already exists or conflict |
| 422 | Unprocessable Entity | Validation error |
| 429 | Too Many Requests | Rate limit exceeded - retry after delay |
| 500 | Internal Server Error | Contact support |
| 503 | Service Unavailable | Temporary outage - retry later |

## GraphQL Error Codes

| Code | Description |
|------|-------------|
| `UNAUTHENTICATED` | Authentication required |
| `FORBIDDEN` | Insufficient permissions |
| `NOT_FOUND` | Resource not found |
| `VALIDATION_ERROR` | Input validation failed |
| `RATE_LIMITED` | Too many requests |
| `INTERNAL_ERROR` | Server error |
| `SERVICE_UNAVAILABLE` | Temporary service issue |

## Common Errors

### Invalid API Key

```json
{
  "errors": [{
    "message": "Invalid API key",
    "extensions": { "code": "UNAUTHENTICATED" }
  }]
}
```

**Resolution**: Check your API key and ensure it's active in your dashboard.

### Rate Limit Exceeded

```json
{
  "errors": [{
    "message": "Rate limit exceeded",
    "extensions": {
      "code": "RATE_LIMITED",
      "retryAfter": 60
    }
  }]
}
```

**Resolution**: Wait for the specified `retryAfter` seconds before retrying.

### Validation Error

```json
{
  "errors": [{
    "message": "Invalid input",
    "extensions": {
      "code": "VALIDATION_ERROR",
      "validationErrors": [{
        "field": "price",
        "message": "Must be greater than 0"
      }]
    }
  }]
}
```

**Resolution**: Fix the validation errors and retry.
```
