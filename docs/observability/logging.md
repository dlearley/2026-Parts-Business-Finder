# Structured Logging

We use [Winston](https://github.com/winstonjs/winston) for structured logging in JSON format.

## Log Levels

- `error`: For critical issues that require immediate attention.
- `warn`: For potential issues or significant but non-failing events (e.g., slow queries).
- `info`: For general operational information.
- `debug`: For detailed information useful during development.

## Best Practices

1.  **Use Contextual Metadata**: Always include relevant IDs (e.g., `requestId`, `userId`, `orderId`) in the metadata object.
2.  **Redact Sensitive Data**: Use `redactSensitiveData` utility before logging objects that might contain PII or credentials.
3.  **Log Errors Properly**: Pass the error object as the second argument to `logger.error` to capture stack traces.

## Examples

```typescript
import { logger } from '../services/logger.service';

logger.info('User logged in', { userId: '123' });

try {
  // ...
} catch (error) {
  logger.error('Failed to process order', { orderId: '456', error });
}
```

## Searching Logs

In ELK or Splunk, you can search by fields:
- `service: "parts-business-finder-api"`
- `level: "error"`
- `requestId: "xyz-123"`
