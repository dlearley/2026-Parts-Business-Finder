import { User, Organization } from '@pbf/types';

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description?: string;
}

export interface Role {
  id: string;
  name: string;
  permissions: Permission[];
  description?: string;
}

export interface UserPermissions {
  userId: string;
  permissions: string[];
  roles: string[];
  organizationId: string;
}

export class RbacService {
  private roleCache = new Map<string, Role>();
  private permissionCache = new Map<string, Permission>();

  /**
   * Check if user has specific permission
   */
  async hasPermission(user: User, permission: string): Promise<boolean> {
    if (!user.permissions) {
      return false;
    }

    // Check direct permissions
    if (user.permissions.includes(permission)) {
      return true;
    }

    // Check role-based permissions
    if (user.roles) {
      for (const roleName of user.roles) {
        const role = await this.getRole(roleName);
        if (role && role.permissions.some(p => p.name === permission)) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Check if user has any of the specified permissions
   */
  async hasAnyPermission(user: User, permissions: string[]): Promise<boolean> {
    for (const permission of permissions) {
      if (await this.hasPermission(user, permission)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check if user has all of the specified permissions
   */
  async hasAllPermissions(user: User, permissions: string[]): Promise<boolean> {
    for (const permission of permissions) {
      if (!await this.hasPermission(user, permission)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Check if user has admin role
   */
  async isAdmin(user: User): Promise<boolean> {
    return user.roles?.includes('admin') || false;
  }

  /**
   * Check if user has manager role
   */
  async isManager(user: User): Promise<boolean> {
    return user.roles?.includes('manager') || false;
  }

  /**
   * Check if user has access to organization data
   */
  async hasOrganizationAccess(user: User, organizationId: string): Promise<boolean> {
    // Admin has access to all organizations
    if (await this.isAdmin(user)) {
      return true;
    }

    // User can only access their own organization
    return user.organizationId === organizationId;
  }

  /**
   * Get role by name (with caching)
   */
  async getRole(roleName: string): Promise<Role | null> {
    if (this.roleCache.has(roleName)) {
      return this.roleCache.get(roleName)!;
    }

    // TODO: Load from database
    // For now, return predefined roles
    const role = await this.loadRoleFromDatabase(roleName);
    if (role) {
      this.roleCache.set(roleName, role);
    }
    return role;
  }

  /**
   * Get all permissions for user
   */
  async getUserPermissions(user: User): Promise<string[]> {
    const permissions = new Set<string>();

    // Add direct permissions
    if (user.permissions) {
      user.permissions.forEach(p => permissions.add(p));
    }

    // Add role-based permissions
    if (user.roles) {
      for (const roleName of user.roles) {
        const role = await this.getRole(roleName);
        if (role) {
          role.permissions.forEach(p => permissions.add(p.name));
        }
      }
    }

    return Array.from(permissions);
  }

  /**
   * Assign role to user
   */
  async assignRole(userId: string, roleName: string): Promise<void> {
    // TODO: Update database
    // TODO: Clear cache
    // TODO: Audit log
  }

  /**
   * Remove role from user
   */
  async removeRole(userId: string, roleName: string): Promise<void> {
    // TODO: Update database
    // TODO: Clear cache
    // TODO: Audit log
  }

  /**
   * Grant permission to user
   */
  async grantPermission(userId: string, permission: string): Promise<void> {
    // TODO: Update database
    // TODO: Audit log
  }

  /**
   * Revoke permission from user
   */
  async revokePermission(userId: string, permission: string): Promise<void> {
    // TODO: Update database
    // TODO: Audit log
  }

  /**
   * Load role from database (placeholder)
   */
  private async loadRoleFromDatabase(roleName: string): Promise<Role | null> {
    // Predefined roles for testing
    const roles: { [key: string]: Role } = {
      admin: {
        id: '1',
        name: 'admin',
        description: 'Administrator with full access',
        permissions: [
          { id: '1', name: 'user.read', resource: 'user', action: 'read', description: 'Read user data' },
          { id: '2', name: 'user.write', resource: 'user', action: 'write', description: 'Write user data' },
          { id: '3', name: 'user.delete', resource: 'user', action: 'delete', description: 'Delete user data' },
          { id: '4', name: 'organization.read', resource: 'organization', action: 'read', description: 'Read organization data' },
          { id: '5', name: 'organization.write', resource: 'organization', action: 'write', description: 'Write organization data' },
          { id: '6', name: 'parts.read', resource: 'parts', action: 'read', description: 'Read parts data' },
          { id: '7', name: 'parts.write', resource: 'parts', action: 'write', description: 'Write parts data' },
          { id: '8', name: 'business.read', resource: 'business', action: 'read', description: 'Read business data' },
          { id: '9', name: 'business.write', resource: 'business', action: 'write', description: 'Write business data' },
        ],
      },
      manager: {
        id: '2',
        name: 'manager',
        description: 'Manager with team access',
        permissions: [
          { id: '10', name: 'user.read', resource: 'user', action: 'read', description: 'Read user data' },
          { id: '11', name: 'user.write', resource: 'user', action: 'write', description: 'Write user data' },
          { id: '12', name: 'parts.read', resource: 'parts', action: 'read', description: 'Read parts data' },
          { id: '13', name: 'parts.write', resource: 'parts', action: 'write', description: 'Write parts data' },
          { id: '14', name: 'business.read', resource: 'business', action: 'read', description: 'Read business data' },
          { id: '15', name: 'business.write', resource: 'business', action: 'write', description: 'Write business data' },
        ],
      },
      user: {
        id: '3',
        name: 'user',
        description: 'Regular user with limited access',
        permissions: [
          { id: '16', name: 'user.read', resource: 'user', action: 'read', description: 'Read own user data' },
          { id: '17', name: 'parts.read', resource: 'parts', action: 'read', description: 'Read parts data' },
          { id: '18', name: 'business.read', resource: 'business', action: 'read', description: 'Read business data' },
        ],
      },
    };

    return roles[roleName] || null;
  }

  /**
   * Clear cache (useful for testing)
   */
  clearCache(): void {
    this.roleCache.clear();
    this.permissionCache.clear();
  }
}

export const rbacService = new RbacService();