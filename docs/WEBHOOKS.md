# Webhooks Guide

Webhooks allow your application to receive real-time notifications when certain events occur in our system.

## Event Types

| Event | Description |
|-------|-------------|
| `business.created` | A new parts business has been added |
| `business.updated` | Business details have changed |
| `business.deleted` | A business has been removed |
| `search.completed` | A complex search operation has finished |
| `alert.triggered` | A saved search alert has been triggered |

## Payload Format

```json
{
  "id": "evt_123abc",
  "event": "business.created",
  "timestamp": "2024-01-15T10:30:00Z",
  "apiVersion": "v1",
  "data": {
    "id": "bus_456def",
    "name": "Quick Fix Auto Parts",
    "category": "auto"
  },
  "signature": "..."
}
```

## Security & Verification
All webhook payloads are signed using HMAC-SHA256. You should verify the signature using your webhook secret.

```typescript
import crypto from 'crypto';

function verifyWebhook(payload: string, signature: string, secret: string): boolean {
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  
  return hmac === signature;
}
```

## Retry Logic
If your server returns anything other than a `2xx` status code, we will retry the delivery with exponential backoff for up to 32 hours.
- Attempt 1: Immediate
- Attempt 2: 5 seconds
- Attempt 3: 5 minutes
- ...
- Attempt 7: 24 hours
