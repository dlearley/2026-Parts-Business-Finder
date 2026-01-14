import { APIErrorResponse, ERROR_CODES } from './error-codes';

export function createErrorResponse(
  code: keyof typeof ERROR_CODES,
  requestId: string,
  details?: APIErrorResponse['error']['details'],
  hint?: string
): APIErrorResponse {
  const config = ERROR_CODES[code];
  return {
    error: {
      code,
      message: config.message,
      status: config.status,
      details,
      requestId,
      timestamp: new Date(),
      documentationUrl: `https://docs.partsfinder.com/errors#${code.toLowerCase().replace(/_/g, '-')}`
    },
    hint
  };
}
