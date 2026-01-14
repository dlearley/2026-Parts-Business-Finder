import { AuthenticationError } from '@/lib/errors/error-types';

import type { ApiMiddleware, AuthUser } from './types';

function parseBearerToken(headerValue: string | null) {
  if (!headerValue) return null;
  const [type, token] = headerValue.split(' ');
  if (type?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

function decodeToken(token: string): AuthUser {
  // Placeholder. In production this should verify JWT signature and claims.
  if (token === 'expired') throw new AuthenticationError('Token expired');

  return {
    id: token,
    roles: []
  };
}

export function withAuthentication(): ApiMiddleware {
  return (next) => async (request, ctx) => {
    const token = parseBearerToken(request.headers.get('authorization')) ?? request.headers.get('x-auth-token');
    if (!token) throw new AuthenticationError();

    const user = decodeToken(token);
    return await next(request, { ...ctx, user });
  };
}
