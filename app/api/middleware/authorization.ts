import { AuthorizationError } from '@/lib/errors/error-types';

import type { ApiMiddleware } from './types';

export function withAuthorization(requiredRoles: string[]): ApiMiddleware {
  return (next) => async (request, ctx) => {
    const userRoles = ctx.user?.roles ?? [];

    const ok = requiredRoles.every((role) => userRoles.includes(role));
    if (!ok) {
      throw new AuthorizationError('Permission denied', {
        requiredRoles,
        userRoles
      });
    }

    return await next(request, ctx);
  };
}
