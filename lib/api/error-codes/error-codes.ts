export interface APIErrorResponse {
  error: {
    code: string;           // Machine-readable code
    message: string;        // User-friendly message
    status: number;         // HTTP status
    details?: {
      field?: string;       // For validation errors
      value?: any;
      constraint?: string;
    }[];
    requestId: string;      // For support requests
    timestamp: Date;
    documentationUrl?: string;
  };
  hint?: string;           // Suggestion for fixing
}

export const ERROR_CODES = {
  INVALID_REQUEST: { status: 400, message: 'Missing required field' },
  INVALID_PARAMETER: { status: 400, message: 'Invalid enum value' },
  VALIDATION_ERROR: { status: 400, message: 'Request validation failed' },
  MISSING_API_KEY: { status: 401, message: 'No API key provided' },
  INVALID_API_KEY: { status: 401, message: 'API key not found' },
  EXPIRED_API_KEY: { status: 401, message: 'Key expired' },
  INSUFFICIENT_SCOPE: { status: 403, message: "Key doesn't have required access" },
  RATE_LIMIT_EXCEEDED: { status: 429, message: 'Too many requests' },
  RESOURCE_NOT_FOUND: { status: 404, message: 'Resource not found' },
  CONFLICT: { status: 409, message: 'Resource already exists' },
  SERVER_ERROR: { status: 500, message: 'Internal server error' },
  SERVICE_UNAVAILABLE: { status: 503, message: 'Service temporarily down' }
};
