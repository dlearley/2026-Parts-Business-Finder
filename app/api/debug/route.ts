import { createApiHandler } from '@/app/api/middleware/create-handler';
import { withErrorHandling } from '@/app/api/middleware/error-handling';
import { getSafePublicConfig, isDebugEnabled } from '@/lib/debug/debug';
import { listIncidents } from '@/lib/monitoring/incidents';

export const runtime = 'nodejs';

function sanitizeHeaders(headers: Headers) {
  const result: Record<string, string> = {};
  headers.forEach((value, key) => {
    if (['authorization', 'cookie', 'set-cookie'].includes(key.toLowerCase())) return;
    result[key] = value;
  });
  return result;
}

const handler = createApiHandler({
  route: '/api/debug',
  middlewares: [withErrorHandling()],
  handler: async (request, ctx) => {
    if (!isDebugEnabled()) {
      return Response.json({ status: 'disabled', requestId: ctx.requestId }, { status: 404 });
    }

    const url = new URL(request.url);
    const mode = url.searchParams.get('mode') ?? 'echo';

    if (mode === 'config') {
      return Response.json({ status: 'ok', requestId: ctx.requestId, config: getSafePublicConfig() });
    }

    if (mode === 'incidents') {
      return Response.json({ status: 'ok', requestId: ctx.requestId, incidents: listIncidents() });
    }

    return Response.json({
      status: 'ok',
      requestId: ctx.requestId,
      request: {
        method: request.method,
        url: request.url,
        headers: sanitizeHeaders(request.headers)
      }
    });
  }
});

export const GET = handler;
