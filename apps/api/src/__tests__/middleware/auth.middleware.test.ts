import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { authMiddleware, optionalAuthMiddleware, adminAuthMiddleware, AuthenticatedRequest } from '../../../middleware/auth';
import { User } from '@pbf/types';

// Mock the auth service
jest.mock('../../../services/auth.service', () => ({
  authService: {
    verifyAccessToken: jest.fn(),
  },
}));

import { authService } from '../../../services/auth.service';

describe('AuthMiddleware', () => {
  let mockRequest: Partial<AuthenticatedRequest>;
  let mockResponse: any;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockRequest = {
      headers: {},
      id: 'test-request-id',
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
    
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Clean up after each test
    jest.restoreAllMocks();
  });

  describe('authMiddleware', () => {
    it('should call next() when valid token is provided', async () => {
      const mockDecoded = {
        sub: 'user-1',
        email: 'test@example.com',
        organizationId: 'org-1',
        roles: ['user'],
        permissions: ['user.read'],
        jti: 'test-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer valid-token',
      };

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(authService.verifyAccessToken).toHaveBeenCalledWith('valid-token');
      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.id).toBe('user-1');
      expect(mockRequest.token).toBe('valid-token');
    });

    it('should return 401 when authorization header is missing', async () => {
      mockRequest.headers = {};

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authorization token is required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when authorization header is empty', async () => {
      mockRequest.headers = {
        authorization: '',
      };

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authorization token is required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when authorization header has invalid Bearer format', async () => {
      mockRequest.headers = {
        authorization: 'InvalidFormat token',
      };

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authorization token is required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when authorization header has only Bearer', async () => {
      mockRequest.headers = {
        authorization: 'Bearer',
      };

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authorization token is required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when token is invalid', async () => {
      (authService.verifyAccessToken as jest.Mock).mockRejectedValue(new Error('Invalid token'));
      
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid token',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when token is expired', async () => {
      (authService.verifyAccessToken as jest.Mock).mockRejectedValue(new Error('Token expired'));
      
      mockRequest.headers = {
        authorization: 'Bearer expired-token',
      };

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Token expired',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle request ID from middleware', async () => {
      const mockDecoded = {
        sub: 'user-1',
        email: 'test@example.com',
        organizationId: 'org-1',
        roles: ['user'],
        permissions: ['user.read'],
        jti: 'test-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer valid-token',
      };
      mockRequest.id = 'custom-request-id';

      await authMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: 'custom-request-id',
        })
      );
    });
  });

  describe('optionalAuthMiddleware', () => {
    it('should call next() when valid token is provided', async () => {
      const mockDecoded = {
        sub: 'user-1',
        email: 'test@example.com',
        organizationId: 'org-1',
        roles: ['user'],
        permissions: ['user.read'],
        jti: 'test-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer valid-token',
      };

      await optionalAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(authService.verifyAccessToken).toHaveBeenCalledWith('valid-token');
      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.token).toBe('valid-token');
    });

    it('should call next() when no token is provided', async () => {
      mockRequest.headers = {};

      await optionalAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(authService.verifyAccessToken).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeUndefined();
    });

    it('should call next() when invalid token is provided', async () => {
      (authService.verifyAccessToken as jest.Mock).mockRejectedValue(new Error('Invalid token'));
      
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      await optionalAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(authService.verifyAccessToken).toHaveBeenCalledWith('invalid-token');
      expect(mockNext).toHaveBeenCalled();
      expect(mockRequest.user).toBeUndefined();
    });

    it('should attach user info when valid token is provided', async () => {
      const mockDecoded = {
        sub: 'user-1',
        email: 'test@example.com',
        organizationId: 'org-1',
        roles: ['user'],
        permissions: ['user.read'],
        jti: 'test-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer valid-token',
      };

      await optionalAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockRequest.user).toEqual({
        id: 'user-1',
        email: 'test@example.com',
        organizationId: 'org-1',
        roles: ['user'],
        permissions: ['user.read'],
      });
    });
  });

  describe('adminAuthMiddleware', () => {
    it('should call next() when user has admin role', async () => {
      const mockDecoded = {
        sub: 'admin-user-1',
        email: 'admin@example.com',
        organizationId: 'org-1',
        roles: ['admin'],
        permissions: ['admin'],
        jti: 'admin-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer admin-token',
      };

      await adminAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(authService.verifyAccessToken).toHaveBeenCalledWith('admin-token');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should return 401 when authentication fails', async () => {
      (authService.verifyAccessToken as jest.Mock).mockRejectedValue(new Error('Invalid token'));
      
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      await adminAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authentication required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 403 when user does not have admin role', async () => {
      const mockDecoded = {
        sub: 'regular-user-1',
        email: 'user@example.com',
        organizationId: 'org-1',
        roles: ['user'],
        permissions: ['user.read'],
        jti: 'user-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer user-token',
      };

      await adminAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Admin access required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 403 when user has no roles', async () => {
      const mockDecoded = {
        sub: 'no-roles-user-1',
        email: 'user@example.com',
        organizationId: 'org-1',
        roles: [],
        permissions: [],
        jti: 'no-roles-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer no-roles-token',
      };

      await adminAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Admin access required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 403 when user roles is undefined', async () => {
      const mockDecoded = {
        sub: 'undefined-roles-user-1',
        email: 'user@example.com',
        organizationId: 'org-1',
        roles: undefined as any,
        permissions: [],
        jti: 'undefined-roles-jti',
        type: 'access' as const,
      };

      (authService.verifyAccessToken as jest.Mock).mockResolvedValue(mockDecoded);
      
      mockRequest.headers = {
        authorization: 'Bearer undefined-roles-token',
      };

      await adminAuthMiddleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Admin access required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});