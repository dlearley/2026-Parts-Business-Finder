# API Error Code Catalog

| Code | Status | Example | Hint |
|------|--------|---------|------|
| `INVALID_REQUEST` | 400 | Missing required field | Check request schema in docs |
| `INVALID_PARAMETER` | 400 | Invalid enum value | Use one of: auto, equipment, tools |
| `VALIDATION_ERROR` | 400 | Email format invalid | Must be valid email address |
| `MISSING_API_KEY` | 401 | No API key provided | Include X-API-Key header |
| `INVALID_API_KEY` | 401 | API key not found | Check key is correct |
| `EXPIRED_API_KEY` | 401 | Key expired | Rotate key using /keys/{id}/rotate |
| `INSUFFICIENT_SCOPE` | 403 | Key doesn't have write access | Request scope upgrade |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests | Wait before retrying |
| `RESOURCE_NOT_FOUND` | 404 | Business with id 123 not found | Check ID is correct |
| `CONFLICT` | 409 | Email already registered | Choose different email |
| `SERVER_ERROR` | 500 | Internal server error | Contact support with requestId |
| `SERVICE_UNAVAILABLE` | 503 | Service temporarily down | Check status page |

## Error Response Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "status": 400,
    "details": [
      {
        "field": "email",
        "value": "invalid-email",
        "constraint": "must be valid email format"
      }
    ],
    "requestId": "req-2024-001-abc123",
    "timestamp": "2024-01-15T10:30:00Z",
    "documentationUrl": "https://docs.partsfinder.com/errors#validation-error"
  },
  "hint": "Email must be in format: user@example.com"
}
```
