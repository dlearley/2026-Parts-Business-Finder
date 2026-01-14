import { ZodError } from 'zod';

import {
  AppError,
  AuthenticationError,
  AuthorizationError,
  NetworkError,
  ServerError,
  TimeoutError,
  UnknownError,
  ValidationError,
  isAppError
} from './error-types';

export function normalizeError(error: unknown): AppError {
  if (isAppError(error)) return error;

  if (error instanceof ZodError) {
    return new ValidationError(
      'Invalid input',
      error.issues.map((issue) => ({
        field: issue.path.join('.') || undefined,
        message: issue.message,
        code: issue.code
      }))
    );
  }

  if (error instanceof DOMException && error.name === 'AbortError') {
    return new TimeoutError('Request timed out');
  }

  if (error instanceof Error) {
    // Best-effort mapping for common auth failures
    const msg = error.message.toLowerCase();
    if (msg.includes('jwt') || msg.includes('token')) return new AuthenticationError('Invalid or expired token');
    if (msg.includes('permission') || msg.includes('forbidden')) return new AuthorizationError('Permission denied');

    return new UnknownError(error.message, undefined, false);
  }

  return new UnknownError('Unexpected error', { original: error as unknown }, false);
}

export function isNetworkFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return msg.includes('network') || msg.includes('failed to fetch') || msg.includes('econnrefused');
}

export function mapApiClientError(error: unknown): AppError {
  const normalized = normalizeError(error);
  if (normalized instanceof TimeoutError) return normalized;
  if (isNetworkFailure(error)) return new NetworkError('Network connectivity issue');
  return normalized;
}

export function toServerError(error: unknown): AppError {
  const normalized = normalizeError(error);
  if (normalized.statusCode >= 500 && !(normalized instanceof ServerError)) {
    return new ServerError(normalized.message, normalized.context, normalized.isOperational);
  }
  return normalized;
}

export function getRequestIdFromHeaders(headers: Headers): string | undefined {
  return headers.get('x-request-id') ?? undefined;
}
