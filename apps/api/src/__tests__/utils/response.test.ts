import { describe, it, expect } from '@jest/globals';
import { 
  createSuccessResponse,
  createErrorResponse,
  createPaginatedResponse,
  extractPaginationParams,
  calculatePaginationMetadata,
  calculateOffset,
  validatePaginationParams,
  createCacheHeaders,
  createNoCacheHeaders,
  extractSortParams,
  createMetadataResponse
} from '../utils/response';

describe('Response Utils', () => {
  describe('createSuccessResponse', () => {
    it('should create success response with data', () => {
      const data = { id: 'test', name: 'Test' };
      const response = createSuccessResponse(data, 'Success message', 'test-request-id');

      expect(response.success).toBe(true);
      expect(response.data).toEqual(data);
      expect(response.message).toBe('Success message');
      expect(response.requestId).toBe('test-request-id');
      expect(response.timestamp).toBeDefined();
    });

    it('should create success response with minimal data', () => {
      const data = { id: 'test' };
      const response = createSuccessResponse(data);

      expect(response.success).toBe(true);
      expect(response.data).toEqual(data);
      expect(response.message).toBeUndefined();
      expect(response.requestId).toBe('unknown');
      expect(response.timestamp).toBeDefined();
    });
  });

  describe('createErrorResponse', () => {
    it('should create error response with message', () => {
      const response = createErrorResponse('Error message', undefined, 'test-request-id');

      expect(response.success).toBe(false);
      expect(response.message).toBe('Error message');
      expect(response.errors).toBeUndefined();
      expect(response.requestId).toBe('test-request-id');
      expect(response.timestamp).toBeDefined();
    });

    it('should create error response with errors array', () => {
      const errors = ['Field is required', 'Invalid format'];
      const response = createErrorResponse('Validation failed', errors);

      expect(response.success).toBe(false);
      expect(response.message).toBe('Validation failed');
      expect(response.errors).toEqual(errors);
      expect(response.requestId).toBe('unknown');
    });
  });

  describe('createPaginatedResponse', () => {
    it('should create paginated response', () => {
      const data = [
        { id: '1', name: 'Item 1' },
        { id: '2', name: 'Item 2' },
        { id: '3', name: 'Item 3' },
      ];

      const response = createPaginatedResponse(data, 1, 2, 3, 'Items retrieved');

      expect(response.success).toBe(true);
      expect(response.data).toEqual(data);
      expect(response.message).toBe('Items retrieved');
      expect(response.pagination.page).toBe(1);
      expect(response.pagination.limit).toBe(2);
      expect(response.pagination.total).toBe(3);
      expect(response.pagination.pages).toBe(2);
      expect(response.pagination.hasNext).toBe(true);
      expect(response.pagination.hasPrev).toBe(false);
    });

    it('should handle empty data', () => {
      const response = createPaginatedResponse([], 1, 10, 0);

      expect(response.success).toBe(true);
      expect(response.data).toEqual([]);
      expect(response.pagination.page).toBe(1);
      expect(response.pagination.total).toBe(0);
      expect(response.pagination.pages).toBe(0);
      expect(response.pagination.hasNext).toBe(false);
      expect(response.pagination.hasPrev).toBe(false);
    });
  });

  describe('extractPaginationParams', () => {
    it('should extract default pagination params', () => {
      const params = extractPaginationParams({});

      expect(params.page).toBe(1);
      expect(params.limit).toBe(10);
    });

    it('should extract custom pagination params', () => {
      const params = extractPaginationParams({ page: '2', limit: '20' });

      expect(params.page).toBe(2);
      expect(params.limit).toBe(20);
    });

    it('should handle invalid page number', () => {
      const params = extractPaginationParams({ page: '0', limit: '10' });

      expect(params.page).toBe(1); // Should default to 1
      expect(params.limit).toBe(10);
    });

    it('should limit maximum page size', () => {
      const params = extractPaginationParams({ page: '1', limit: '150' });

      expect(params.page).toBe(1);
      expect(params.limit).toBe(100); // Should limit to 100
    });
  });

  describe('calculatePaginationMetadata', () => {
    it('should calculate metadata for first page', () => {
      const metadata = calculatePaginationMetadata(1, 10, 25);

      expect(metadata.page).toBe(1);
      expect(metadata.limit).toBe(10);
      expect(metadata.total).toBe(25);
      expect(metadata.pages).toBe(3);
      expect(metadata.hasNext).toBe(true);
      expect(metadata.hasPrev).toBe(false);
      expect(metadata.hasFirst).toBe(false);
      expect(metadata.hasLast).toBe(true);
      expect(metadata.nextPage).toBe(2);
      expect(metadata.prevPage).toBeNull();
    });

    it('should calculate metadata for middle page', () => {
      const metadata = calculatePaginationMetadata(2, 10, 25);

      expect(metadata.page).toBe(2);
      expect(metadata.hasNext).toBe(true);
      expect(metadata.hasPrev).toBe(true);
      expect(metadata.hasFirst).toBe(true);
      expect(metadata.hasLast).toBe(true);
      expect(metadata.nextPage).toBe(3);
      expect(metadata.prevPage).toBe(1);
    });

    it('should calculate metadata for last page', () => {
      const metadata = calculatePaginationMetadata(3, 10, 25);

      expect(metadata.page).toBe(3);
      expect(metadata.hasNext).toBe(false);
      expect(metadata.hasPrev).toBe(true);
      expect(metadata.hasFirst).toBe(true);
      expect(metadata.hasLast).toBe(false);
      expect(metadata.nextPage).toBeNull();
      expect(metadata.prevPage).toBe(2);
    });
  });

  describe('calculateOffset', () => {
    it('should calculate offset for first page', () => {
      const offset = calculateOffset(1, 10);
      expect(offset).toBe(0);
    });

    it('should calculate offset for second page', () => {
      const offset = calculateOffset(2, 10);
      expect(offset).toBe(10);
    });

    it('should calculate offset for fifth page', () => {
      const offset = calculateOffset(5, 20);
      expect(offset).toBe(80);
    });
  });

  describe('validatePaginationParams', () => {
    it('should return no errors for valid params', () => {
      const errors = validatePaginationParams(1, 10);
      expect(errors).toHaveLength(0);
    });

    it('should return error for invalid page', () => {
      const errors = validatePaginationParams(0, 10);
      expect(errors).toContain('Page must be a positive integer');
    });

    it('should return error for negative page', () => {
      const errors = validatePaginationParams(-1, 10);
      expect(errors).toContain('Page must be a positive integer');
    });

    it('should return error for invalid limit', () => {
      const errors = validatePaginationParams(1, 0);
      expect(errors).toContain('Limit must be an integer between 1 and 100');
    });

    it('should return error for limit too high', () => {
      const errors = validatePaginationParams(1, 101);
      expect(errors).toContain('Limit must be an integer between 1 and 100');
    });

    it('should return multiple errors for multiple invalid params', () => {
      const errors = validatePaginationParams(0, 101);
      expect(errors).toHaveLength(2);
      expect(errors).toContain('Page must be a positive integer');
      expect(errors).toContain('Limit must be an integer between 1 and 100');
    });
  });

  describe('createCacheHeaders', () => {
    it('should create cache headers with default max age', () => {
      const headers = createCacheHeaders();

      expect(headers['Cache-Control']).toBe('public, max-age=300');
      expect(headers['ETag']).toBeDefined();
      expect(headers['ETag']).toMatch(/^".*"$/);
    });

    it('should create cache headers with custom max age', () => {
      const headers = createCacheHeaders(600);

      expect(headers['Cache-Control']).toBe('public, max-age=600');
    });
  });

  describe('createNoCacheHeaders', () => {
    it('should create no-cache headers', () => {
      const headers = createNoCacheHeaders();

      expect(headers['Cache-Control']).toBe('no-cache, no-store, must-revalidate');
      expect(headers['Pragma']).toBe('no-cache');
      expect(headers['Expires']).toBe('0');
    });
  });

  describe('extractSortParams', () => {
    it('should extract valid sort params', () => {
      const allowedFields = ['name', 'createdAt', 'updatedAt'];
      const params = extractSortParams({ sortBy: 'name', sortOrder: 'ASC' }, allowedFields);

      expect(params.sortBy).toBe('name');
      expect(params.sortOrder).toBe('ASC');
    });

    it('should handle invalid sort field', () => {
      const allowedFields = ['name', 'createdAt', 'updatedAt'];
      const params = extractSortParams({ sortBy: 'invalid', sortOrder: 'ASC' }, allowedFields);

      expect(params.sortBy).toBeUndefined();
      expect(params.sortOrder).toBe('ASC');
    });

    it('should handle case-insensitive sort order', () => {
      const allowedFields = ['name', 'createdAt', 'updatedAt'];
      const params = extractSortParams({ sortBy: 'name', sortOrder: 'desc' }, allowedFields);

      expect(params.sortBy).toBe('name');
      expect(params.sortOrder).toBe('DESC');
    });

    it('should handle missing sort params', () => {
      const allowedFields = ['name', 'createdAt', 'updatedAt'];
      const params = extractSortParams({}, allowedFields);

      expect(params.sortBy).toBeUndefined();
      expect(params.sortOrder).toBeUndefined();
    });
  });

  describe('createMetadataResponse', () => {
    it('should create response with metadata', () => {
      const data = { id: 'test' };
      const metadata = { version: '1.0.0', environment: 'test' };
      const response = createMetadataResponse(data, metadata, 'Success', 'test-request-id');

      expect(response.success).toBe(true);
      expect(response.data).toEqual(data);
      expect(response.message).toBe('Success');
      expect(response.metadata).toEqual(metadata);
      expect(response.requestId).toBe('test-request-id');
    });

    it('should create response with minimal data', () => {
      const data = { id: 'test' };
      const metadata = { version: '1.0.0' };
      const response = createMetadataResponse(data, metadata);

      expect(response.success).toBe(true);
      expect(response.data).toEqual(data);
      expect(response.message).toBeUndefined();
      expect(response.metadata).toEqual(metadata);
      expect(response.requestId).toBe('unknown');
    });
  });
});