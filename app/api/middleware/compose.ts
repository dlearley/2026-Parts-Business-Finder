import type { ApiHandler, ApiMiddleware } from './types';

export function composeMiddleware(...middlewares: ApiMiddleware[]) {
  return (handler: ApiHandler): ApiHandler => {
    return middlewares.reduceRight((next, mw) => mw(next), handler);
  };
}
