import type { AppError, ErrorDetail } from './error-types';

export type StandardErrorResponse = {
  status: 'error';
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
    requestId: string;
    stack?: string;
  };
  timestamp: string;
};

export function createErrorResponse(
  error: AppError,
  requestId: string,
  options?: {
    includeStack?: boolean;
  }
): StandardErrorResponse {
  const includeStack = options?.includeStack ?? process.env.NODE_ENV !== 'production';

  return {
    status: 'error',
    error: {
      code: error.code,
      message: error.isOperational ? error.message : 'Internal server error',
      details: error.details,
      requestId,
      stack: includeStack ? error.stack : undefined
    },
    timestamp: new Date().toISOString()
  };
}
