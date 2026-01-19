# Webhook Infrastructure & Real-Time Integration System

A comprehensive webhook infrastructure enabling real-time bidirectional synchronization between Parts Finder and CRM systems.

## Overview

This system provides:
- **Webhook Management**: Full CRUD operations for webhook endpoints
- **Event-Driven Architecture**: RabbitMQ-based event bus for reliable message delivery
- **Lead Scoring & Auto-Qualification**: Intelligent lead qualification based on search behavior
- **Real-Time Sync**: Bi-directional data synchronization between Parts Finder and CRM
- **Reliable Delivery**: Circuit breakers, retry logic, and dead letter queues
- **Comprehensive Monitoring**: Analytics, metrics, and health monitoring

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│  Parts Finder   │    │   Webhook Hub    │    │   CRM System    │
│                 │    │                  │    │                 │
│ • Customer Data │────▶│ • Event Bus      │────▶│ • Lead Management│
│ • Search Events │    │ • Webhook Mgmt   │    │ • Customer Sync │
│ • Lead Signals  │◀────│ • Delivery Queue│◀────│ • Enrichment    │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │   Data Layer     │
                       │                  │
                       │ • PostgreSQL     │
                       │ • Redis Cache    │
                       │ • Event Storage  │
                       └──────────────────┘
```

## Quick Start

### Prerequisites

- Node.js 18+ 
- Redis
- RabbitMQ (optional, falls back to in-memory)
- PostgreSQL (optional, falls back to in-memory)

### Installation

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit configuration
nano .env

# Start the service
npm start
```

### Basic Usage

#### 1. Create a Webhook

```bash
curl -X POST http://localhost:3000/api/webhooks \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "customer-123",
    "url": "https://your-app.com/webhooks/parts-finder",
    "events": ["customer.created", "lead.auto_qualified"],
    "rate_limit": 1000,
    "timeout_ms": 30000
  }'
```

#### 2. Publish an Event

```bash
curl -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{
    "event_type": "customer.created",
    "data": {
      "customer_id": "cust-123",
      "email": "john@example.com",
      "company": "ABC Manufacturing"
    }
  }'
```

#### 3. Monitor Webhook Delivery

```bash
curl http://localhost:3000/api/webhooks/{webhook-id}/metrics
```

## API Reference

### Webhook Management

#### Create Webhook
```http
POST /api/webhooks
Content-Type: application/json

{
  "customer_id": "customer-123",
  "url": "https://example.com/webhook",
  "events": ["customer.created", "lead.auto_qualified"],
  "rate_limit": 1000,
  "timeout_ms": 30000,
  "headers": {
    "Authorization": "Bearer your-token"
  }
}
```

#### List Webhooks
```http
GET /api/webhooks?customer_id=customer-123&is_active=true&event_type=customer.created
```

#### Update Webhook
```http
PATCH /api/webhooks/{webhook-id}
Content-Type: application/json

{
  "url": "https://updated-example.com/webhook",
  "is_active": false,
  "rate_limit": 500
}
```

#### Test Webhook
```http
POST /api/webhooks/{webhook-id}/test
Content-Type: application/json

{
  "event_type": "customer.created",
  "test_data": {
    "customer_id": "test-customer",
    "email": "test@example.com",
    "company": "Test Company"
  }
}
```

### Event Management

#### Publish Event
```http
POST /api/events
Content-Type: application/json

{
  "event_type": "lead.auto_qualified",
  "data": {
    "lead_id": "lead-123",
    "customer_id": "cust-456",
    "email": "jane@example.com",
    "company": "XYZ Corp",
    "qualification_score": 85,
    "search_pattern": {
      "searches_30d": 15,
      "unique_parts": 25,
      "result_clicks": 12,
      "import_count": 2
    }
  }
}
```

#### Get Events
```http
GET /api/events?event_type=customer.created&processed=false&limit=50
```

#### Replay Events
```http
POST /api/events/replay
Content-Type: application/json

{
  "event_ids": ["evt-123", "evt-456"],
  "target_webhooks": ["webhook-789"]
}
```

### Monitoring & Analytics

#### Dashboard
```http
GET /dashboard
```

#### Analytics
```http
GET /analytics?period=24h
```

#### Health Check
```http
GET /health
```

## Event Types

### Parts Finder → CRM Events

| Event Type | Description | Trigger |
|------------|------------|---------|
| `customer.created` | New customer registered | User registration |
| `customer.updated` | Customer profile changes | Profile updates |
| `search.performed` | Customer searches for parts | Search queries |
| `search_result.clicked` | Customer clicks search result | Part selection |
| `lead.auto_qualified` | System qualifies lead | High-intent behavior |
| `import.completed` | Bulk import finished | Import operations |
| `pricing.updated` | Pricing changes | Admin updates |

### CRM → Parts Finder Events

| Event Type | Description | Trigger |
|------------|------------|---------|
| `lead.assigned` | Sales rep assigned | Manual assignment |
| `lead.contacted` | Sales contact made | Contact logged |
| `lead.converted` | Lead became customer | Deal closed |
| `customer.enriched` | CRM adds customer data | Data enrichment |
| `note.added` | Sales note added | Activity logging |
| `task.created` | Follow-up task created | Task management |

## Webhook Security

### Signature Verification

All webhooks include HMAC-SHA256 signatures for verification:

```
X-Webhook-Signature: sha256=5d77a726b5fb1f2be18f5f1a53e8f4c8e3b8d2c1f7e4a9b6c3d0e7f8a9b0c1
X-Webhook-ID: wh_delivery_xyz
X-Webhook-Timestamp: 1705755005
```

#### Signature Verification (Node.js)

```javascript
const crypto = require('crypto');

function verifySignature(payload, signature, secret, timestamp, webhookId) {
  const computedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${webhookId}.${timestamp}.${JSON.stringify(payload)}`)
    .digest('hex');
    
  const expectedSignature = `sha256=${computedSignature}`;
  
  return signature === expectedSignature;
}
```

#### Signature Verification (Python)

```python
import hmac
import hashlib
import json

def verify_signature(payload, signature, secret, timestamp, webhook_id):
    expected_signature = f"sha256={hmac.new(secret.encode(), f'{webhook_id}.{timestamp}.{json.dumps(payload)}'.encode(), hashlib.sha256).hexdigest()}"
    return hmac.compare_digest(signature, expected_signature)
```

### Rate Limiting

Webhooks are subject to rate limits based on subscription tier:

| Tier | Events/Hour | Webhooks | Retention |
|------|-------------|----------|-----------|
| Free | 100 | 1 | 7 days |
| Pro | 10,000 | 10 | 90 days |
| Enterprise | Unlimited | Unlimited | 1 year |

## Lead Scoring Algorithm

The system automatically scores leads based on search behavior:

### Scoring Components

1. **Search Frequency** (0-30 points)
   - 20+ searches/30 days: 30 points
   - 10-19 searches/30 days: 25 points
   - 5-9 searches/30 days: 20 points
   - 2-4 searches/30 days: 10 points

2. **Part Diversity** (0-25 points)
   - 50+ unique parts: 25 points
   - 25-49 unique parts: 20 points
   - 10-24 unique parts: 15 points
   - 5-9 unique parts: 10 points

3. **Engagement Rate** (0-25 points)
   - 80%+ click-through: 25 points
   - 60-79% click-through: 20 points
   - 40-59% click-through: 15 points
   - 20-39% click-through: 10 points

4. **Business Indicators** (0-20 points)
   - 5+ imports: 20 points
   - 2-4 imports: 15 points
   - 1 import: 10 points

### Auto-Qualification

Leads scoring 70+ points are automatically:
- Created as qualified leads
- Assigned to sales reps
- Synced to CRM
- Notified to sales team

## Configuration

### Environment Variables

```bash
# Server Configuration
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/parts_finder_crm
REDIS_URL=redis://localhost:6379

# Security
JWT_SECRET=your-super-secret-jwt-key
WEBHOOK_SECRET_KEY=your-webhook-secret-key
WEBHOOK_ENCRYPTION_KEY=your-32-character-encryption-key

# Message Queue
RABBITMQ_URL=amqp://localhost:5672

# External Services
PARTS_FINDER_API_URL=http://localhost:3001
CRM_API_URL=http://localhost:3002

# Rate Limiting
WEBHOOK_RATE_LIMIT_TIER1=100
WEBHOOK_RATE_LIMIT_TIER2=10000
WEBHOOK_RATE_LIMIT_TIER3=unlimited

# Lead Management
LEAD_QUALIFICATION_THRESHOLD=70
AUTO_ASSIGN_LEADS=true
LEAD_ASSIGNMENT_STRATEGY=round-robin

# Delivery Configuration
WEBHOOK_TIMEOUT_MS=30000
WEBHOOK_MAX_RETRIES=7
WEBHOOK_RETRY_DELAYS=1,2,4,8,16,32,60

# Monitoring
LOG_LEVEL=info
ENABLE_METRICS=true
```

## Monitoring

### Key Metrics

- **Delivery Success Rate**: Target > 99.9%
- **Delivery Latency**: p95 < 5 seconds
- **Lead Enrichment Latency**: < 10 seconds
- **Event Processing Lag**: < 1 minute
- **Circuit Breaker Open Rate**: < 1%
- **Dead Letter Queue Size**: < 10 messages

### Health Checks

The system provides comprehensive health monitoring:

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-20T10:30:00Z",
  "services": {
    "database": {
      "status": "healthy",
      "webhooks_count": 25,
      "events_count": 15420,
      "deliveries_count": 8945
    },
    "eventBus": {
      "isConnected": true,
      "subscribersCount": 12
    },
    "webhookDelivery": {
      "status": "healthy",
      "active_deliveries": 3,
      "queued_deliveries": 0
    }
  }
}
```

## Error Handling

### Circuit Breaker Pattern

The system implements circuit breakers to prevent cascade failures:

- **Closed**: Normal operation
- **Open**: Too many failures, blocking requests
- **Half-Open**: Testing if service recovered

### Dead Letter Queue

Failed webhook deliveries are moved to DLQ for:
- Manual inspection
- Retry strategies
- Error analysis

### Retry Strategy

Exponential backoff with jitter:
```
Attempt 1: 1 second delay
Attempt 2: 2 seconds delay
Attempt 3: 4 seconds delay
Attempt 4: 8 seconds delay
Attempt 5: 16 seconds delay
Attempt 6: 32 seconds delay
Attempt 7: 60 seconds delay
```

## Development

### Running Tests

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Coverage report
npm run test:coverage
```

### Code Quality

```bash
# Linting
npm run lint

# Formatting
npm run format
```

### Development Server

```bash
# Auto-restart on changes
npm run dev
```

## Deployment

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

### Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webhook-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: webhook-service
  template:
    metadata:
      labels:
        app: webhook-service
    spec:
      containers:
      - name: webhook-service
        image: webhook-service:latest
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: webhook-secrets
              key: database-url
```

## Troubleshooting

### Common Issues

#### Webhook Delivery Failures
1. Check endpoint availability: `curl -I {webhook-url}`
2. Verify signature secret matches
3. Check rate limits not exceeded
4. Review circuit breaker status

#### Event Processing Delays
1. Check queue health: `/health`
2. Review event bus connection status
3. Monitor delivery queue size
4. Check for dead letter queue backlog

#### Lead Scoring Issues
1. Verify customer search behavior data
2. Check qualification threshold configuration
3. Review auto-assignment settings
4. Monitor CRM sync status

### Debug Mode

Enable debug logging:
```bash
LOG_LEVEL=debug npm start
```

### Performance Tuning

#### Database Optimization
- Use connection pooling
- Index frequently queried fields
- Implement data retention policies

#### Message Queue Optimization
- Tune prefetch counts
- Configure dead letter exchanges
- Monitor queue depths

#### Webhook Delivery Optimization
- Increase worker pool size
- Tune timeout values
- Implement request batching

## Support

For technical support:
- Check the [API Documentation](http://localhost:3000/docs)
- Review system health: `/health`
- Check delivery metrics: `/api/webhooks/{id}/metrics`
- Monitor event processing: `/analytics`

## License

ISC License - see LICENSE file for details.