# API Deprecation Procedures

## Deprecation Lifecycle

### 1. Announcement (Month 0)
- Announce on changelog
- Send email to API users
- Add deprecation headers
- Document replacement

### 2. Grace Period (Months 1-6)
- Old endpoint still works
- Emit deprecation warnings in headers
- Encourage migration
- Provide migration guides

### 3. Sunset (Month 6+)
- Remove endpoint
- Return 410 Gone
- Archive documentation

## Deprecation Headers
```
Deprecation: true
Sunset: Wed, 15 Jul 2025 10:00:00 GMT
Link: <https://docs.partsfinder.com/migration-guide>; rel="deprecation"
X-API-Warn: "This endpoint is deprecated. Use /v2/search instead."
```

## Example: Deprecating Search v1

### v1 endpoint - deprecated
```
GET /v1/search
Headers: {
  'Deprecation': 'true',
  'Sunset': 'Wed, 15 Jul 2025 10:00:00 GMT'
}
```

### After sunset date
```
GET /v1/search
Response 410: {
  "error": {
    "code": "ENDPOINT_DISCONTINUED",
    "message": "This endpoint was discontinued on 15 July 2025",
    "suggestedEndpoint": "/v2/search",
    "migrationGuideUrl": "https://docs.partsfinder.com/v1-to-v2-migration"
  }
}
```
