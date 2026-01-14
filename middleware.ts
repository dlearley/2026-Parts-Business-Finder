import { NextResponse, type NextRequest } from 'next/server';

import { logger } from './lib/logger/logger.service';

function generateRequestId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `req-${Math.random().toString(16).slice(2)}-${Date.now()}`;
}

function generateTraceId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `trace-${Math.random().toString(16).slice(2)}-${Date.now()}`;
}

export function middleware(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') ?? generateRequestId();
  const traceId = request.headers.get('x-trace-id') ?? generateTraceId();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);
  requestHeaders.set('x-trace-id', traceId);

  logger.info('Request received', {
    requestId,
    traceId,
    method: request.method,
    path: request.nextUrl.pathname,
    userAgent: request.headers.get('user-agent')
  });

  const response = NextResponse.next({
    request: {
      headers: requestHeaders
    }
  });

  response.headers.set('x-request-id', requestId);
  response.headers.set('x-trace-id', traceId);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
