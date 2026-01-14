import { createErrorResponse } from '@/lib/errors/response';
import { toServerError } from '@/lib/errors/error-handler';
import { logger } from '@/lib/logger/logger.service';
import { observeHttpRequest } from '@/lib/monitoring/metrics';

import type { ApiMiddleware } from './types';

export function withErrorHandling(): ApiMiddleware {
  return (next) => async (request, ctx) => {
    const start = Date.now();

    try {
      const response = await next(request, ctx);
      const durationMs = Date.now() - start;

      observeHttpRequest({
        method: request.method,
        route: ctx.route,
        statusCode: response.status,
        durationMs
      });

      logger.info('Request completed', {
        requestId: ctx.requestId,
        traceId: ctx.traceId,
        method: request.method,
        route: ctx.route,
        status: response.status,
        duration: durationMs
      });

      const headers = new Headers(response.headers);
      headers.set('x-request-id', ctx.requestId);
      if (ctx.traceId) headers.set('x-trace-id', ctx.traceId);
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    } catch (error) {
      const err = toServerError(error);
      const durationMs = Date.now() - start;

      observeHttpRequest({
        method: request.method,
        route: ctx.route,
        statusCode: err.statusCode,
        durationMs,
        errorCode: err.code
      });

      logger.captureException(err, {
        requestId: ctx.requestId,
        traceId: ctx.traceId,
        route: ctx.route,
        method: request.method,
        url: request.url,
        duration: durationMs
      });

      const res = Response.json(createErrorResponse(err, ctx.requestId), { status: err.statusCode });
      res.headers.set('x-request-id', ctx.requestId);
      if (ctx.traceId) res.headers.set('x-trace-id', ctx.traceId);
      return res;
    }
  };
}
