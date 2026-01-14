# Error Handling Guide

## Error classification

Errors extend `AppError` (`/lib/errors/error-types.ts`).

- `ValidationError` (400)
- `AuthenticationError` (401)
- `AuthorizationError` (403)
- `NotFoundError` (404)
- `ConflictError` (409)
- `RateLimitError` (429)
- `ServerError` (500)
- `UnavailableError` (503)
- `TimeoutError` (504)
- `NetworkError` (503)
- `UnknownError` (500)

## Standard error response format

Produced by `/app/api/middleware/error-handling.ts`:

```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{"field": "email", "message": "Invalid email"}],
    "requestId": "req-123"
  },
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

## Adding new errors

1. Add a new subclass in `/lib/errors/error-types.ts`.
2. Ensure it has a stable `code` and correct `statusCode`.
3. Throw it from route logic or middleware.

## Server-side pattern

Wrap route handlers with the middleware stack:

- `withErrorHandling()`
- `withRequestValidation(schema)`
- `withAuthentication()` (as needed)
- `withAuthorization([roles])` (as needed)

## Client-side pattern

- `ErrorBoundary` prevents white-screen failures.
- `apiFetch()` normalizes network/timeouts and surfaces structured errors.
- Global handlers capture unhandled promise rejections.
