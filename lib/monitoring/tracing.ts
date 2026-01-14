import type { Span } from '@opentelemetry/api';
import { SpanStatusCode, context, propagation, trace } from '@opentelemetry/api';

let started = false;

export async function initTracing() {
  if (started) return;
  if (process.env.OTEL_ENABLED !== 'true') return;

  const { NodeSDK } = await import('@opentelemetry/sdk-node');
  const { getNodeAutoInstrumentations } = await import('@opentelemetry/auto-instrumentations-node');

  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME ?? 'parts-business-finder',
    instrumentations: [getNodeAutoInstrumentations()]
  });

  await sdk.start();
  started = true;
}

export function getTracer() {
  return trace.getTracer('parts-business-finder');
}

export function startActiveSpan<T>(
  name: string,
  options: {
    attributes?: Record<string, string | number | boolean>;
  },
  fn: (span: Span) => T
): T {
  const tracer = getTracer();

  return tracer.startActiveSpan(name, (span) => {
    if (options.attributes) {
      for (const [key, value] of Object.entries(options.attributes)) {
        span.setAttribute(key, value);
      }
    }

    try {
      const result = fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.recordException(err as any);
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw err;
    } finally {
      span.end();
    }
  });
}

export function injectTraceHeaders(headers: Headers) {
  const carrier: Record<string, string> = {};
  propagation.inject(context.active(), carrier);
  for (const [k, v] of Object.entries(carrier)) headers.set(k, v);
}
