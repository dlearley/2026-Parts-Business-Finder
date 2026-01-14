import type { ZodSchema } from 'zod';

import { ValidationError } from '@/lib/errors/error-types';

import type { ApiMiddleware } from './types';

export function withRequestValidation(schema: ZodSchema): ApiMiddleware {
  return (next) => async (request, ctx) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = undefined;
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        'Invalid input',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || undefined,
          message: issue.message,
          code: issue.code
        }))
      );
    }

    return await next(request, { ...ctx, body: parsed.data });
  };
}
