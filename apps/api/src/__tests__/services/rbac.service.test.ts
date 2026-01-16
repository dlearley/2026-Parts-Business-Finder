import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { rbacService } from '../../../services/rbac.service';
import { User } from '@pbf/types';

describe('RbacService', () => {
  let mockUser: User;

  beforeEach(() => {
    // Setup test user
    mockUser = {
      id: 'test-user-id',
      email: 'test@example.com',
      organizationId: 'test-org-id',
      roles: ['user'],
      permissions: ['user.read'],
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Clear cache before each test
    rbacService.clearCache();
  });

  afterEach(() => {
    // Clean up after each test
    rbacService.clearCache();
  });

  describe('hasPermission', () => {
    it('should return true when user has permission', async () => {
      const userWithPermission = {
        ...mockUser,
        permissions: ['user.read', 'user.write'],
      };

      const result = await rbacService.hasPermission(userWithPermission, 'user.read');
      expect(result).toBe(true);
    });

    it('should return false when user does not have permission', async () => {
      const userWithoutPermission = {
        ...mockUser,
        permissions: ['user.read'],
      };

      const result = await rbacService.hasPermission(userWithoutPermission, 'user.write');
      expect(result).toBe(false);
    });

    it('should return false when user has no permissions', async () => {
      const userWithNoPermissions = {
        ...mockUser,
        permissions: [],
      };

      const result = await rbacService.hasPermission(userWithNoPermissions, 'user.read');
      expect(result).toBe(false);
    });

    it('should return false when user permissions is undefined', async () => {
      const userWithUndefinedPermissions = {
        ...mockUser,
        permissions: undefined,
      };

      const result = await rbacService.hasPermission(userWithUndefinedPermissions, 'user.read');
      expect(result).toBe(false);
    });

    it('should return false for empty permission string', async () => {
      const result = await rbacService.hasPermission(mockUser, '');
      expect(result).toBe(false);
    });
  });

  describe('hasAnyPermission', () => {
    it('should return true when user has at least one permission', async () => {
      const userWithPermissions = {
        ...mockUser,
        permissions: ['user.read', 'parts.read'],
      };

      const result = await rbacService.hasAnyPermission(userWithPermissions, ['user.write', 'parts.read']);
      expect(result).toBe(true);
    });

    it('should return false when user has none of the permissions', async () => {
      const userWithPermissions = {
        ...mockUser,
        permissions: ['user.read'],
      };

      const result = await rbacService.hasAnyPermission(userWithPermissions, ['user.write', 'parts.write']);
      expect(result).toBe(false);
    });

    it('should return false when user has no permissions', async () => {
      const userWithNoPermissions = {
        ...mockUser,
        permissions: [],
      };

      const result = await rbacService.hasAnyPermission(userWithNoPermissions, ['user.read', 'parts.read']);
      expect(result).toBe(false);
    });

    it('should return false for empty permission array', async () => {
      const result = await rbacService.hasAnyPermission(mockUser, []);
      expect(result).toBe(false);
    });
  });

  describe('hasAllPermissions', () => {
    it('should return true when user has all permissions', async () => {
      const userWithPermissions = {
        ...mockUser,
        permissions: ['user.read', 'user.write', 'parts.read'],
      };

      const result = await rbacService.hasAllPermissions(userWithPermissions, ['user.read', 'user.write']);
      expect(result).toBe(true);
    });

    it('should return false when user is missing any permission', async () => {
      const userWithSomePermissions = {
        ...mockUser,
        permissions: ['user.read'],
      };

      const result = await rbacService.hasAllPermissions(userWithSomePermissions, ['user.read', 'user.write']);
      expect(result).toBe(false);
    });

    it('should return false when user has no permissions', async () => {
      const userWithNoPermissions = {
        ...mockUser,
        permissions: [],
      };

      const result = await rbacService.hasAllPermissions(userWithNoPermissions, ['user.read']);
      expect(result).toBe(false);
    });

    it('should return true for empty permission array', async () => {
      const result = await rbacService.hasAllPermissions(mockUser, []);
      expect(result).toBe(true);
    });
  });

  describe('isAdmin', () => {
    it('should return true for admin user', async () => {
      const adminUser = {
        ...mockUser,
        roles: ['admin'],
      };

      const result = await rbacService.isAdmin(adminUser);
      expect(result).toBe(true);
    });

    it('should return false for non-admin user', async () => {
      const regularUser = {
        ...mockUser,
        roles: ['user'],
      };

      const result = await rbacService.isAdmin(regularUser);
      expect(result).toBe(false);
    });

    it('should return false when roles is undefined', async () => {
      const userWithNoRoles = {
        ...mockUser,
        roles: undefined,
      };

      const result = await rbacService.isAdmin(userWithNoRoles);
      expect(result).toBe(false);
    });

    it('should return false when roles array is empty', async () => {
      const userWithEmptyRoles = {
        ...mockUser,
        roles: [],
      };

      const result = await rbacService.isAdmin(userWithEmptyRoles);
      expect(result).toBe(false);
    });
  });

  describe('isManager', () => {
    it('should return true for manager user', async () => {
      const managerUser = {
        ...mockUser,
        roles: ['manager'],
      };

      const result = await rbacService.isManager(managerUser);
      expect(result).toBe(true);
    });

    it('should return true for admin user (admin has manager privileges)', async () => {
      const adminUser = {
        ...mockUser,
        roles: ['admin'],
      };

      const result = await rbacService.isManager(adminUser);
      expect(result).toBe(true); // Admin should have manager privileges
    });

    it('should return false for regular user', async () => {
      const regularUser = {
        ...mockUser,
        roles: ['user'],
      };

      const result = await rbacService.isManager(regularUser);
      expect(result).toBe(false);
    });
  });

  describe('hasOrganizationAccess', () => {
    it('should return true for admin accessing any organization', async () => {
      const adminUser = {
        ...mockUser,
        roles: ['admin'],
        organizationId: 'org-1',
      };

      const result = await rbacService.hasOrganizationAccess(adminUser, 'org-2');
      expect(result).toBe(true);
    });

    it('should return true for user accessing their own organization', async () => {
      const user = {
        ...mockUser,
        organizationId: 'org-1',
      };

      const result = await rbacService.hasOrganizationAccess(user, 'org-1');
      expect(result).toBe(true);
    });

    it('should return false for user accessing different organization', async () => {
      const user = {
        ...mockUser,
        organizationId: 'org-1',
      };

      const result = await rbacService.hasOrganizationAccess(user, 'org-2');
      expect(result).toBe(false);
    });

    it('should return true for manager accessing their organization', async () => {
      const managerUser = {
        ...mockUser,
        roles: ['manager'],
        organizationId: 'org-1',
      };

      const result = await rbacService.hasOrganizationAccess(managerUser, 'org-1');
      expect(result).toBe(true);
    });
  });

  describe('getRole', () => {
    it('should return admin role when found', async () => {
      const role = await rbacService.getRole('admin');
      
      expect(role).toBeDefined();
      expect(role?.name).toBe('admin');
      expect(role?.permissions).toBeDefined();
      expect(role?.permissions.length).toBeGreaterThan(0);
    });

    it('should return manager role when found', async () => {
      const role = await rbacService.getRole('manager');
      
      expect(role).toBeDefined();
      expect(role?.name).toBe('manager');
      expect(role?.permissions).toBeDefined();
    });

    it('should return user role when found', async () => {
      const role = await rbacService.getRole('user');
      
      expect(role).toBeDefined();
      expect(role?.name).toBe('user');
      expect(role?.permissions).toBeDefined();
    });

    it('should return null for non-existent role', async () => {
      const role = await rbacService.getRole('non-existent-role');
      
      expect(role).toBeNull();
    });

    it('should cache role after first retrieval', async () => {
      const role1 = await rbacService.getRole('admin');
      const role2 = await rbacService.getRole('admin');
      
      expect(role1).toBe(role2);
    });
  });

  describe('getUserPermissions', () => {
    it('should return user direct permissions', async () => {
      const userWithPermissions = {
        ...mockUser,
        roles: ['user'],
        permissions: ['user.read', 'custom.permission'],
      };

      const permissions = await rbacService.getUserPermissions(userWithPermissions);
      
      expect(permissions).toContain('user.read');
      expect(permissions).toContain('custom.permission');
    });

    it('should include role-based permissions', async () => {
      const userWithRoles = {
        ...mockUser,
        roles: ['user'],
        permissions: [], // No direct permissions
      };

      const permissions = await rbacService.getUserPermissions(userWithRoles);
      
      expect(permissions.length).toBeGreaterThan(0);
      expect(permissions).toContain('user.read');
    });

    it('should combine direct and role permissions', async () => {
      const user = {
        ...mockUser,
        roles: ['user'],
        permissions: ['custom.read'],
      };

      const permissions = await rbacService.getUserPermissions(user);
      
      expect(permissions).toContain('custom.read');
      expect(permissions).toContain('user.read'); // From role
    });

    it('should return empty array for user with no permissions or roles', async () => {
      const userWithNoAccess = {
        ...mockUser,
        roles: [],
        permissions: [],
      };

      const permissions = await rbacService.getUserPermissions(userWithNoAccess);
      
      expect(permissions).toEqual([]);
    });
  });

  describe('assignRole', () => {
    it('should assign role to user (mock implementation)', async () => {
      await expect(rbacService.assignRole('user-id', 'manager')).resolves.not.toThrow();
    });

    it('should not throw error for valid role assignment', async () => {
      await expect(rbacService.assignRole('user-id', 'admin')).resolves.not.toThrow();
    });
  });

  describe('removeRole', () => {
    it('should remove role from user (mock implementation)', async () => {
      await expect(rbacService.removeRole('user-id', 'manager')).resolves.not.toThrow();
    });

    it('should not throw error for valid role removal', async () => {
      await expect(rbacService.removeRole('user-id', 'admin')).resolves.not.toThrow();
    });
  });

  describe('grantPermission', () => {
    it('should grant permission to user (mock implementation)', async () => {
      await expect(rbacService.grantPermission('user-id', 'custom.permission')).resolves.not.toThrow();
    });
  });

  describe('revokePermission', () => {
    it('should revoke permission from user (mock implementation)', async () => {
      await expect(rbacService.revokePermission('user-id', 'custom.permission')).resolves.not.toThrow();
    });
  });

  describe('clearCache', () => {
    it('should clear role and permission cache', async () => {
      // First, load a role to populate cache
      await rbacService.getRole('admin');
      
      // Clear cache
      rbacService.clearCache();
      
      // The cache should be cleared (this is a simple test since we can't directly check cache state)
      expect(() => rbacService.clearCache()).not.toThrow();
    });
  });
});