# Distributed Tracing

We use OpenTelemetry and Jaeger for distributed tracing.

## How it works

1.  **Instrumentation**: Node.js auto-instrumentation automatically captures traces for HTTP requests, database queries, and other common operations.
2.  **Context Propagation**: Trace IDs are propagated across service boundaries via HTTP headers.
3.  **Visualization**: Traces are exported to Jaeger for visualization and analysis.

## Usage

In development, ensure `OTEL_SDK_ENABLED=true` is set in your `.env`. You can then view traces at `http://localhost:16686`.

## Manual Instrumentation

```typescript
import { trace } from '@opentelemetry/api';

const tracer = trace.getTracer('my-service');

async function myOperation() {
  return tracer.startActiveSpan('myOperation', async (span) => {
    try {
      // ... do work
    } finally {
      span.end();
    }
  });
}
```

## Trace ID in Logs

Each log entry includes the `traceId` if an active span exists, allowing you to correlate logs with specific request traces.
Additionally, the `X-Trace-Id` header is returned in API responses.
