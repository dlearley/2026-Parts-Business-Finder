import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { 
  requirePermission, 
  requireAdmin, 
  requireManager, 
  requireUserRead, 
  requireUserWrite,
  requireOrganizationRead,
  requireOrganizationWrite,
  requirePartsRead,
  requirePartsWrite,
  requireBusinessRead,
  requireBusinessWrite
} from '../../../middleware/permission';
import { AuthenticatedRequest } from '../../../middleware/auth';
import { User } from '@pbf/types';

// Mock the RBAC service
jest.mock('../../../services/rbac.service', () => ({
  rbacService: {
    hasPermission: jest.fn(),
    hasAnyPermission: jest.fn(),
    hasAllPermissions: jest.fn(),
    hasOrganizationAccess: jest.fn(),
  },
}));

import { rbacService } from '../../../services/rbac.service';

describe('PermissionMiddleware', () => {
  let mockRequest: Partial<AuthenticatedRequest>;
  let mockResponse: any;
  let mockNext: jest.Mock;
  let mockUser: User;

  beforeEach(() => {
    mockUser = {
      id: 'test-user-id',
      email: 'test@example.com',
      organizationId: 'org-1',
      roles: ['user'],
      permissions: ['user.read'],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockRequest = {
      headers: {},
      user: mockUser,
      params: {},
      body: {},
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

  describe('requirePermission', () => {
    it('should call next() when user has required permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      const middleware = requirePermission({ permission: 'user.write' });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'user.write');
      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should return 403 when user lacks required permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(false);
      
      const middleware = requirePermission({ permission: 'user.write' });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'user.write');
      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Insufficient permissions',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', async () => {
      mockRequest.user = undefined;
      
      const middleware = requirePermission({ permission: 'user.write' });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authentication required',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should check any permission when multiple permissions provided', async () => {
      (rbacService.hasAnyPermission as jest.Mock).mockResolvedValue(true);
      
      const middleware = requirePermission({ 
        permissions: ['user.write', 'parts.write'],
        requireAll: false 
      });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasAnyPermission).toHaveBeenCalledWith(mockUser, ['user.write', 'parts.write']);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should check all permissions when requireAll is true', async () => {
      (rbacService.hasAllPermissions as jest.Mock).mockResolvedValue(true);
      
      const middleware = requirePermission({ 
        permissions: ['user.write', 'parts.write'],
        requireAll: true 
      });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasAllPermissions).toHaveBeenCalledWith(mockUser, ['user.write', 'parts.write']);
      expect(mockNext).toHaveBeenCalled();
    });

    it('should check organization access when organizationField is provided', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      (rbacService.hasOrganizationAccess as jest.Mock).mockResolvedValue(true);
      
      mockRequest.params = { orgId: 'org-2' };
      
      const middleware = requirePermission({ 
        permission: 'user.write',
        organizationField: 'orgId'
      });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasOrganizationAccess).toHaveBeenCalledWith(mockUser, 'org-2');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should return 403 when organization access is denied', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      (rbacService.hasOrganizationAccess as jest.Mock).mockResolvedValue(false);
      
      mockRequest.params = { orgId: 'org-2' };
      
      const middleware = requirePermission({ 
        permission: 'user.write',
        organizationField: 'orgId'
      });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasOrganizationAccess).toHaveBeenCalledWith(mockUser, 'org-2');
      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied to this organization',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle organization access check with body field', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      (rbacService.hasOrganizationAccess as jest.Mock).mockResolvedValue(true);
      
      mockRequest.body = { organizationId: 'org-3' };
      
      const middleware = requirePermission({ 
        permission: 'user.write',
        organizationField: 'organizationId'
      });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasOrganizationAccess).toHaveBeenCalledWith(mockUser, 'org-3');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      (rbacService.hasPermission as jest.Mock).mockRejectedValue(new Error('Database error'));
      
      const middleware = requirePermission({ permission: 'user.write' });
      await middleware(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Permission check failed',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireAdmin', () => {
    it('should allow admin user', async () => {
      const adminUser = { ...mockUser, roles: ['admin'] };
      mockRequest.user = adminUser;
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireAdmin(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(adminUser, 'admin');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should deny non-admin user', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(false);
      
      await requireAdmin(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Insufficient permissions',
        requestId: 'test-request-id',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireManager', () => {
    it('should allow manager user', async () => {
      const managerUser = { ...mockUser, roles: ['manager'] };
      mockRequest.user = managerUser;
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireManager(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(managerUser, 'manager');
      expect(mockNext).toHaveBeenCalled();
    });

    it('should allow admin user', async () => {
      const adminUser = { ...mockUser, roles: ['admin'] };
      mockRequest.user = adminUser;
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireManager(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(adminUser, 'manager');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requireUserRead', () => {
    it('should check user.read permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireUserRead(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'user.read');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requireUserWrite', () => {
    it('should check user.write permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireUserWrite(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'user.write');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requireOrganizationRead', () => {
    it('should check organization.read permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireOrganizationRead(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'organization.read');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requireOrganizationWrite', () => {
    it('should check organization.write permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireOrganizationWrite(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'organization.write');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requirePartsRead', () => {
    it('should check parts.read permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requirePartsRead(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'parts.read');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requirePartsWrite', () => {
    it('should check parts.write permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requirePartsWrite(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'parts.write');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requireBusinessRead', () => {
    it('should check business.read permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireBusinessRead(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'business.read');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requireBusinessWrite', () => {
    it('should check business.write permission', async () => {
      (rbacService.hasPermission as jest.Mock).mockResolvedValue(true);
      
      await requireBusinessWrite(mockRequest as AuthenticatedRequest, mockResponse, mockNext);

      expect(rbacService.hasPermission).toHaveBeenCalledWith(mockUser, 'business.write');
      expect(mockNext).toHaveBeenCalled();
    });
  });
});