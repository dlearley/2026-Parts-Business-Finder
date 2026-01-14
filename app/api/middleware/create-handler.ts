import { runWithLogContext } from '@/lib/logger/contextual';

import { composeMiddleware } from './compose';
import type { ApiHandler, ApiMiddleware } from './types';

export function createApiHandler(options: {
  route: string;
  handler: ApiHandler;
  middlewares?: ApiMiddleware[];
}) {
  const wrapped = composeMiddleware(...(options.middlewares ?? []))(options.handler);

  return async (request: Request, ctx: { params?: Record<string, string> }) => {
    const requestId = request.headers.get('x-request-id') ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `req-${Date.now()}`);

    const traceId = request.headers.get('x-trace-id') ?? request.headers.get('traceparent') ?? undefined;

    return await runWithLogContext(
      {
        requestId,
        traceId
      },
      () => wrapped(request, { requestId, traceId, route: options.route, params: ctx.params })
    );
  };
}
