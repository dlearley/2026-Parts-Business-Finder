# Content Personalization API Documentation

## Base URL

```
http://localhost:3000/api/v1/personalization
```

## Authentication

All endpoints require authentication via JWT token in the Authorization header:

```
Authorization: Bearer <token>
```

## Endpoints

### 1. Get Personalization Context

Get the personalization context for a user including segments and applied rules.

**Endpoint:** `POST /context`

**Request Body:**
```json
{
  "userId": "user123",
  "contentType": "homepage",
  "locale": "en"
}
```

**Response:**
```json
{
  "userId": "user123",
  "segments": ["vip_customer", "frequent_buyer"],
  "appliedRules": ["rule1", "rule2"],
  "personalizedData": {
    "segments": [...],
    "rules": [...],
    "preferences": {...},
    "theme": {...}
  },
  "theme": {
    "name": "default",
    "colorScheme": {...}
  },
  "metadata": {
    "locale": "en",
    "timestamp": "2024-01-15T10:00:00Z"
  }
}
```

---

### 2. Get Personalized Homepage

Get a personalized homepage layout for the user.

**Endpoint:** `GET /homepage`

**Query Parameters:**
- `userId` (required): User ID
- `locale` (optional): Locale code (default: 'en')

**Response:**
```json
{
  "sections": [
    {
      "id": "hero",
      "type": "hero",
      "title": "Welcome Back, VIP Member!",
      "subtitle": "Exclusive offers just for you",
      "visible": true,
      "order": 0,
      "highlighted": false
    },
    {
      "id": "recommendations",
      "type": "recommendations",
      "title": "Recommended for You",
      "visible": true,
      "order": 1
    }
  ]
}
```

---

### 3. Personalize Search Results

Reorder and personalize search results based on user preferences.

**Endpoint:** `POST /search-results`

**Request Body:**
```json
{
  "userId": "user123",
  "searchQuery": "brake pads",
  "results": [
    { "id": "part1", "name": "Premium Brake Pad", "price": 50 },
    { "id": "part2", "name": "Economy Brake Pad", "price": 25 }
  ],
  "filters": {
    "priceRange": [0, 100],
    "brand": "toyota"
  }
}
```

**Response:**
```json
{
  "results": [
    {
      "id": "part2",
      "name": "Economy Brake Pad",
      "price": 25,
      "personalized": true
    },
    {
      "id": "part1",
      "name": "Premium Brake Pad",
      "price": 50
    }
  ]
}
```

---

### 4. Get Personalized Navigation

Get personalized navigation menu structure.

**Endpoint:** `GET /navigation/:userId`

**Response:**
```json
{
  "id": "nav1",
  "userId": "user123",
  "menuStructure": {
    "items": [
      { "id": "home", "label": "Home", "path": "/" },
      { "id": "shop", "label": "Shop", "path": "/shop" }
    ]
  },
  "hiddenItems": ["advanced-search"],
  "promotedItems": ["my-orders", "reorder"],
  "customLabels": {
    "shop": "Browse Parts"
  },
  "expiresAt": "2024-01-16T10:00:00Z"
}
```

---

### 5. Get Personalized Pricing

Get personalized pricing for parts including discounts and promotions.

**Endpoint:** `POST /pricing`

**Request Body:**
```json
{
  "userId": "user123",
  "partIds": ["part1", "part2", "part3"]
}
```

**Response:**
```json
{
  "pricing": {
    "part1": {
      "basePrice": 100,
      "discount": 15,
      "finalPrice": 85,
      "promotions": ["VIP Member Discount"],
      "currency": "USD"
    },
    "part2": {
      "basePrice": 50,
      "discount": 10,
      "finalPrice": 45,
      "promotions": ["Loyalty Discount"],
      "currency": "USD"
    }
  }
}
```

---

### 6. Get Content Blocks

Get personalized content blocks (banners, recommendations, etc.).

**Endpoint:** `POST /content-blocks`

**Request Body:**
```json
{
  "userId": "user123",
  "blockType": "banner",
  "context": {
    "page": "homepage"
  }
}
```

**Response:**
```json
{
  "blocks": [
    {
      "id": "vip-banner",
      "type": "banner",
      "title": "VIP Exclusive",
      "message": "15% off all orders this week",
      "cta": "Shop Now",
      "style": "gold"
    }
  ]
}
```

---

### 7. Generate Personalized Email

Generate personalized email content.

**Endpoint:** `POST /email-content`

**Request Body:**
```json
{
  "userId": "user123",
  "emailType": "promotional",
  "data": {
    "campaign": "summer-sale"
  }
}
```

**Response:**
```json
{
  "to": "user@example.com",
  "subject": "Exclusive VIP Offer for John!",
  "body": "As a VIP member, enjoy 15% off...",
  "cta": "Shop VIP Deals",
  "segments": ["vip_customer"],
  "template": "promotional"
}
```

---

### 8. Evaluate User Segments

Evaluate which segments a user belongs to.

**Endpoint:** `POST /segments/evaluate`

**Request Body:**
```json
{
  "userId": "user123"
}
```

**Response:**
```json
{
  "userId": "user123",
  "segments": [
    {
      "segmentId": "seg1",
      "segmentName": "VIP Customers",
      "segmentType": "loyalty",
      "score": 0.95,
      "memberSince": "2024-01-01T00:00:00Z"
    }
  ],
  "evaluatedAt": "2024-01-15T10:00:00Z"
}
```

---

### 9. Bulk Evaluate Segments

Evaluate segments for multiple users at once.

**Endpoint:** `POST /segments/bulk-evaluate`

**Request Body:**
```json
{
  "userIds": ["user1", "user2", "user3"]
}
```

**Response:**
```json
{
  "results": [
    {
      "userId": "user1",
      "segments": [...],
      "evaluatedAt": "2024-01-15T10:00:00Z"
    },
    ...
  ]
}
```

---

### 10. Test Rule

Test if a rule would match for a given user context.

**Endpoint:** `POST /rules/test`

**Request Body:**
```json
{
  "ruleId": "rule1",
  "userId": "user123",
  "context": {
    "segments": ["vip"],
    "profile": { "loyaltyTier": "platinum" }
  }
}
```

**Response:**
```json
{
  "matched": true,
  "actions": [
    {
      "type": "replace",
      "target": "hero",
      "value": {...}
    }
  ]
}
```

---

### 11. Get Metrics

Get personalization metrics and analytics.

**Endpoint:** `GET /metrics`

**Query Parameters:**
- `contentType` (optional): Filter by content type
- `startDate` (optional): Start date (ISO format)
- `endDate` (optional): End date (ISO format)
- `ruleId` (optional): Filter by rule ID
- `segmentId` (optional): Filter by segment ID

**Response:**
```json
{
  "totalViews": 1000,
  "totalClicks": 150,
  "totalConversions": 45,
  "ctr": 15.0,
  "conversionRate": 30.0,
  "avgTimeSpent": 120
}
```

---

### 12. Create Rule

Create a new personalization rule.

**Endpoint:** `POST /rules`

**Request Body:**
```json
{
  "name": "VIP Banner",
  "description": "Show VIP banner",
  "ruleType": "content_swap",
  "conditions": {
    "rules": [
      {
        "field": "profile.loyaltyTier",
        "operator": "equals",
        "value": "platinum"
      }
    ],
    "logic": "AND"
  },
  "actions": [
    {
      "type": "replace",
      "target": "hero",
      "value": {
        "title": "Welcome VIP!"
      }
    }
  ],
  "targetSegments": ["vip"],
  "priority": 10,
  "createdBy": "admin"
}
```

**Response:**
```json
{
  "id": "rule1",
  "name": "VIP Banner",
  "active": true,
  "createdAt": "2024-01-15T10:00:00Z",
  ...
}
```

---

### 13. Update Rule

Update an existing rule.

**Endpoint:** `PUT /rules/:id`

**Request Body:**
```json
{
  "name": "Updated VIP Banner",
  "active": false
}
```

**Response:**
```json
{
  "id": "rule1",
  "name": "Updated VIP Banner",
  "active": false,
  "updatedAt": "2024-01-15T11:00:00Z",
  ...
}
```

---

### 14. Get Rules

List all personalization rules.

**Endpoint:** `GET /rules`

**Query Parameters:**
- `ruleType` (optional): Filter by rule type
- `active` (optional): Filter by active status (true/false)

**Response:**
```json
{
  "rules": [
    {
      "id": "rule1",
      "name": "VIP Banner",
      "ruleType": "content_swap",
      "priority": 10,
      "active": true,
      "testingVariants": []
    }
  ]
}
```

---

### 15. Delete Rule

Delete a personalization rule.

**Endpoint:** `DELETE /rules/:id`

**Response:** `204 No Content`

---

### 16. Get Segments

List all user segments.

**Endpoint:** `GET /segments`

**Query Parameters:**
- `segmentType` (optional): Filter by segment type
- `active` (optional): Filter by active status

**Response:**
```json
{
  "segments": [
    {
      "id": "seg1",
      "name": "VIP Customers",
      "segmentType": "loyalty",
      "active": true,
      "users": [...]
    }
  ]
}
```

---

### 17. Create Segment

Create a new user segment.

**Endpoint:** `POST /segments`

**Request Body:**
```json
{
  "name": "Premium Users",
  "description": "High-value customers",
  "segmentType": "loyalty",
  "rules": {
    "conditions": [
      {
        "field": "profile.lifetimeSpend",
        "operator": "greater_than",
        "value": 1000
      }
    ],
    "logic": "AND",
    "minScore": 0.7
  }
}
```

**Response:**
```json
{
  "id": "seg2",
  "name": "Premium Users",
  "active": true,
  "createdAt": "2024-01-15T10:00:00Z",
  ...
}
```

---

### 18. Get Personalization Coverage

Get coverage metrics for personalization.

**Endpoint:** `GET /analytics/coverage`

**Query Parameters:**
- `startDate` (optional): Start date
- `endDate` (optional): End date

**Response:**
```json
{
  "totalUsers": 10000,
  "personalizedUsers": 8500,
  "coveragePercentage": 85.0,
  "avgSegmentsPerUser": 2.3,
  "avgRulesApplied": 3.5
}
```

---

### 19. Get Segment Performance

Get performance metrics for all segments.

**Endpoint:** `GET /analytics/segment-performance`

**Query Parameters:**
- `startDate` (optional): Start date
- `endDate` (optional): End date

**Response:**
```json
{
  "performance": [
    {
      "segmentId": "seg1",
      "segmentName": "VIP Customers",
      "memberCount": 500,
      "metrics": {
        "totalViews": 5000,
        "totalClicks": 750,
        "ctr": 15.0,
        "conversionRate": 25.0
      }
    }
  ]
}
```

---

### 20. Get Rule Performance

Get performance metrics for all rules.

**Endpoint:** `GET /analytics/rule-performance`

**Query Parameters:**
- `startDate` (optional): Start date
- `endDate` (optional): End date

**Response:**
```json
{
  "performance": [
    {
      "ruleId": "rule1",
      "ruleName": "VIP Banner",
      "applicationsCount": 1000,
      "metrics": {
        "totalViews": 1000,
        "totalClicks": 200,
        "ctr": 20.0
      },
      "effectivenessScore": 85
    }
  ]
}
```

---

### 21. Track Metric

Track a personalization metric.

**Endpoint:** `POST /metrics/track`

**Request Body:**
```json
{
  "userId": "user123",
  "contentType": "homepage",
  "metric": "views",
  "value": 1,
  "metadata": {
    "segmentId": "seg1",
    "ruleId": "rule1"
  }
}
```

**Response:**
```json
{
  "success": true
}
```

---

## Error Responses

All endpoints return standard error responses:

```json
{
  "error": "Error message",
  "statusCode": 400,
  "timestamp": "2024-01-15T10:00:00Z"
}
```

### Error Codes

- `400` - Bad Request (invalid parameters)
- `401` - Unauthorized (missing or invalid token)
- `404` - Not Found (resource doesn't exist)
- `500` - Internal Server Error

---

## Rate Limiting

- Default: 100 requests per minute per user
- Burst: 20 requests per second

Rate limit headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1610712000
```

---

## WebSocket Events

Connect to: `ws://localhost:3001/personalization?userId=user123`

### Client Events

**Subscribe to content updates:**
```javascript
socket.emit('personalization:content-updated', { userId: 'user123' });
```

**Subscribe to segment changes:**
```javascript
socket.emit('personalization:segment-changed', {
  userId: 'user123',
  segments: ['vip', 'premium']
});
```

### Server Events

**Content updated:**
```javascript
socket.on('personalization:content-updated', (data) => {
  // data: { content, timestamp }
});
```

**Segment changed:**
```javascript
socket.on('personalization:segment-changed', (data) => {
  // data: { segments, timestamp }
});
```

**Rules updated:**
```javascript
socket.on('personalization:rules-updated', (data) => {
  // data: { message, timestamp }
});
```

---

## Best Practices

1. **Cache responses** - Use cache headers and ETags
2. **Batch requests** - Use bulk endpoints when possible
3. **Handle fallbacks** - Always have default content
4. **Monitor metrics** - Track personalization effectiveness
5. **Respect privacy** - Honor user preferences

---

## SDK Usage (JavaScript)

```javascript
import { PersonalizationClient } from '@automotive/personalization-sdk';

const client = new PersonalizationClient({
  apiUrl: 'http://localhost:3000',
  token: 'your-jwt-token'
});

// Get personalized homepage
const homepage = await client.getHomepage('user123');

// Get personalized pricing
const pricing = await client.getPricing('user123', ['part1', 'part2']);

// Track metric
await client.trackMetric('user123', 'homepage', 'views', 1);
```

---

For more information, see the [full documentation](PERSONALIZATION.md).
