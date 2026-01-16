/**
 * Utility functions for handling API responses
 */

export interface SuccessResponse<T = any> {
  success: true;
  data?: T;
  message?: string;
  requestId: string;
  timestamp: string;
}

export interface ErrorResponse {
  success: false;
  message: string;
  errors?: string[];
  requestId: string;
  timestamp: string;
}

export interface PaginatedResponse<T = any> extends SuccessResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

/**
 * Create a successful API response
 */
export function createSuccessResponse<T = any>(
  data: T,
  message?: string,
  requestId?: string
): SuccessResponse<T> {
  return {
    success: true,
    data,
    message,
    requestId: requestId || 'unknown',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create an error API response
 */
export function createErrorResponse(
  message: string,
  errors?: string[],
  requestId?: string
): ErrorResponse {
  return {
    success: false,
    message,
    errors,
    requestId: requestId || 'unknown',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create a paginated response
 */
export function createPaginatedResponse<T = any>(
  data: T[],
  page: number,
  limit: number,
  total: number,
  message?: string,
  requestId?: string
): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / limit);
  
  return {
    success: true,
    data,
    message,
    pagination: {
      page,
      limit,
      total,
      pages: totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    requestId: requestId || 'unknown',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Extract pagination parameters from request query
 */
export function extractPaginationParams(query: any): { page: number; limit: number } {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '10', 10)));
  
  return { page, limit };
}

/**
 * Calculate pagination metadata
 */
export function calculatePaginationMetadata(
  page: number,
  limit: number,
  total: number
) {
  const totalPages = Math.ceil(total / limit);
  
  return {
    page,
    limit,
    total,
    pages: totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
    hasFirst: page > 1,
    hasLast: page < totalPages,
    nextPage: page < totalPages ? page + 1 : null,
    prevPage: page > 1 ? page - 1 : null,
  };
}

/**
 * Calculate offset for database queries
 */
export function calculateOffset(page: number, limit: number): number {
  return (page - 1) * limit;
}

/**
 * Validate pagination parameters
 */
export function validatePaginationParams(page: number, limit: number): string[] {
  const errors: string[] = [];
  
  if (!Number.isInteger(page) || page < 1) {
    errors.push('Page must be a positive integer');
  }
  
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.push('Limit must be an integer between 1 and 100');
  }
  
  return errors;
}

/**
 * Create response headers for caching
 */
export function createCacheHeaders(maxAge: number = 300): Record<string, string> {
  return {
    'Cache-Control': `public, max-age=${maxAge}`,
    'ETag': `"${Date.now()}"`,
  };
}

/**
 * Create response headers for no caching
 */
export function createNoCacheHeaders(): Record<string, string> {
  return {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  };
}

/**
 * Extract and validate sort parameters
 */
export function extractSortParams(query: any, allowedFields: string[]): { sortBy?: string; sortOrder?: 'ASC' | 'DESC' } {
  const sortBy = query.sortBy && allowedFields.includes(query.sortBy) ? query.sortBy : undefined;
  const sortOrder = query.sortOrder && ['ASC', 'DESC', 'asc', 'desc'].includes(query.sortOrder) 
    ? query.sortOrder.toUpperCase() as 'ASC' | 'DESC'
    : undefined;
    
  return { sortBy, sortOrder };
}

/**
 * Create response with metadata
 */
export function createMetadataResponse<T = any>(
  data: T,
  metadata: Record<string, any>,
  message?: string,
  requestId?: string
): SuccessResponse<T> & { metadata: Record<string, any> } {
  return {
    success: true,
    data,
    message,
    metadata,
    requestId: requestId || 'unknown',
    timestamp: new Date().toISOString(),
  };
}