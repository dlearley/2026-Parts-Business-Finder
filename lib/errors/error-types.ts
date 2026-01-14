export type ErrorDetail = {
  field?: string;
  message: string;
  code?: string;
};

export class AppError extends Error {
  public readonly name = 'AppError';

  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
    public readonly context?: Record<string, unknown>,
    public readonly isOperational: boolean = true,
    public readonly details?: ErrorDetail[]
  ) {
    super(message);
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  public readonly name = 'ValidationError';

  constructor(message = 'Invalid input', details?: ErrorDetail[], context?: Record<string, unknown>) {
    super('VALIDATION_ERROR', message, 400, context, true, details);
  }
}

export class AuthenticationError extends AppError {
  public readonly name = 'AuthenticationError';

  constructor(message = 'Authentication required', context?: Record<string, unknown>) {
    super('AUTHENTICATION_ERROR', message, 401, context);
  }
}

export class AuthorizationError extends AppError {
  public readonly name = 'AuthorizationError';

  constructor(message = 'Permission denied', context?: Record<string, unknown>) {
    super('AUTHORIZATION_ERROR', message, 403, context);
  }
}

export class NotFoundError extends AppError {
  public readonly name = 'NotFoundError';

  constructor(message = 'Resource not found', context?: Record<string, unknown>) {
    super('NOT_FOUND', message, 404, context);
  }
}

export class ConflictError extends AppError {
  public readonly name = 'ConflictError';

  constructor(message = 'Conflict', context?: Record<string, unknown>) {
    super('CONFLICT', message, 409, context);
  }
}

export class RateLimitError extends AppError {
  public readonly name = 'RateLimitError';

  constructor(message = 'Rate limit exceeded', context?: Record<string, unknown>) {
    super('RATE_LIMIT_EXCEEDED', message, 429, context);
  }
}

export class ServerError extends AppError {
  public readonly name = 'ServerError';

  constructor(message = 'Internal server error', context?: Record<string, unknown>, isOperational = false) {
    super('INTERNAL_SERVER_ERROR', message, 500, context, isOperational);
  }
}

export class UnavailableError extends AppError {
  public readonly name = 'UnavailableError';

  constructor(message = 'Service unavailable', context?: Record<string, unknown>) {
    super('SERVICE_UNAVAILABLE', message, 503, context);
  }
}

export class TimeoutError extends AppError {
  public readonly name = 'TimeoutError';

  constructor(message = 'Request timeout', context?: Record<string, unknown>) {
    super('TIMEOUT', message, 504, context);
  }
}

export class NetworkError extends AppError {
  public readonly name = 'NetworkError';

  constructor(message = 'Network error', context?: Record<string, unknown>) {
    super('NETWORK_ERROR', message, 503, context);
  }
}

export class UnknownError extends AppError {
  public readonly name = 'UnknownError';

  constructor(message = 'Unexpected error', context?: Record<string, unknown>, isOperational = false) {
    super('UNKNOWN_ERROR', message, 500, context, isOperational);
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
