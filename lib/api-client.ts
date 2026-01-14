import { AppError, NetworkError, TimeoutError, UnknownError, ValidationError } from '@/lib/errors/error-types';
import { mapApiClientError } from '@/lib/errors/error-handler';

import type { StandardErrorResponse } from '@/lib/errors/response';

export type ApiClientOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  timeoutMs?: number;
  retries?: number;
  onError?: (error: AppError) => void;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffDelay(attempt: number) {
  const base = 250 * 2 ** attempt;
  const jitter = Math.floor(Math.random() * 100);
  return Math.min(4000, base + jitter);
}

function generateRequestId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `req-${Math.random().toString(16).slice(2)}-${Date.now()}`;
}

function tryParseErrorPayload(payload: unknown): StandardErrorResponse | null {
  const p = payload as any;
  if (!p || typeof p !== 'object') return null;
  if (p.status !== 'error') return null;
  if (!p.error || typeof p.error.code !== 'string') return null;
  return p as StandardErrorResponse;
}

export async function apiFetch<T>(url: string, options?: ApiClientOptions): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 10_000;
  const retries = options?.retries ?? 3;

  const requestId = (options?.headers as any)?.['x-request-id'] ?? generateRequestId();

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'content-type': 'application/json',
          'x-request-id': requestId,
          ...(options?.headers ?? {})
        },
        body: options?.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal
      });

      clearTimeout(timeout);

      const contentType = response.headers.get('content-type') ?? '';

      if (!response.ok) {
        let payload: unknown = null;

        if (contentType.includes('application/json')) {
          try {
            payload = await response.json();
          } catch {
            payload = null;
          }
        } else {
          payload = await response.text().catch(() => null);
        }

        const standard = tryParseErrorPayload(payload);

        if (standard) {
          const appErr = new AppError(
            standard.error.code,
            standard.error.message,
            response.status,
            {
              requestId: standard.error.requestId,
              url
            },
            true,
            standard.error.details
          );

          options?.onError?.(appErr);
          throw appErr;
        }

        const fallback = new UnknownError('Request failed', { status: response.status, payload });
        options?.onError?.(fallback);
        throw fallback;
      }

      if (!contentType.includes('application/json')) {
        return (await response.text()) as unknown as T;
      }

      return (await response.json()) as T;
    } catch (error) {
      clearTimeout(timeout);
      const mapped = mapApiClientError(error);

      const isRetryable =
        mapped instanceof NetworkError ||
        mapped instanceof TimeoutError ||
        (mapped instanceof UnknownError && attempt < retries);

      if (!isRetryable || attempt === retries) {
        options?.onError?.(mapped);
        throw mapped;
      }

      await sleep(backoffDelay(attempt));
      continue;
    }
  }

  throw new ValidationError('Unreachable');
}
