import { prisma } from '@pbf/database';
import { logger } from '../utils/logger';
import { Role, Permission } from '../types/auth.types';
import { config } from '../config/app.config';

export class RbacService {
  private static instance: RbacService;

  // Permission cache: Map<userId, Set<Permission>>
  private permissionCache: Map<string, Set<Permission>> = new Map();

  private constructor() {
    // Load role permissions mapping
    this.initializeRolePermissions();
  }

  public static getInstance(): RbacService {
    if (!RbacService.instance) {
      RbacService.instance = new RbacService();
    }
    return RbacService.instance;
  }

  // Role-to-Permission mapping (in-memory for performance)
  private rolePermissions: Record<Role, Set<Permission>> = {
    // SUPER_ADMIN has all permissions
    [Role.SUPER_ADMIN]: new Set([
      Permission.CREATE_USER,
      Permission.READ_USER,
      Permission.UPDATE_USER,
      Permission.DELETE_USER,
      Permission.LIST_USERS,
      Permission.CREATE_ORG,
      Permission.READ_ORG,
      Permission.UPDATE_ORG,
      Permission.DELETE_ORG,
      Permission.LIST_ORGS,
      Permission.CREATE_PART,
      Permission.READ_PART,
      Permission.UPDATE_PART,
      Permission.DELETE_PART,
      Permission.LIST_PARTS,
      Permission.EXPORT_PARTS,
      Permission.CREATE_BUSINESS,
      Permission.READ_BUSINESS,
      Permission.UPDATE_BUSINESS,
      Permission.DELETE_BUSINESS,
      Permission.LIST_BUSINESSES,
      Permission.CREATE_API_KEY,
      Permission.REVOKE_API_KEY,
      Permission.LIST_API_KEYS,
      Permission.VIEW_REPORTS,
      Permission.VIEW_AUDIT_LOGS,
    ]),

    // ORG_ADMIN has full organization-level permissions
    [Role.ORG_ADMIN]: new Set([
      Permission.CREATE_USER,
      Permission.READ_USER,
      Permission.UPDATE_USER,
      Permission.DELETE_USER,
      Permission.LIST_USERS,
      Permission.READ_ORG,
      Permission.UPDATE_ORG,
      Permission.CREATE_PART,
      Permission.READ_PART,
      Permission.UPDATE_PART,
      Permission.DELETE_PART,
      Permission.LIST_PARTS,
      Permission.EXPORT_PARTS,
      Permission.CREATE_BUSINESS,
      Permission.READ_BUSINESS,
      Permission.UPDATE_BUSINESS,
      Permission.DELETE_BUSINESS,
      Permission.LIST_BUSINESSES,
      Permission.CREATE_API_KEY,
      Permission.REVOKE_API_KEY,
      Permission.LIST_API_KEYS,
      Permission.VIEW_REPORTS,
      Permission.VIEW_AUDIT_LOGS,
    ]),

    // MANAGER has team-level permissions
    [Role.MANAGER]: new Set([
      Permission.CREATE_USER,
      Permission.READ_USER,
      Permission.UPDATE_USER,
      Permission.LIST_USERS,
      Permission.READ_ORG,
      Permission.CREATE_PART,
      Permission.READ_PART,
      Permission.UPDATE_PART,
      Permission.DELETE_PART,
      Permission.LIST_PARTS,
      Permission.EXPORT_PARTS,
      Permission.CREATE_BUSINESS,
      Permission.READ_BUSINESS,
      Permission.UPDATE_BUSINESS,
      Permission.LIST_BUSINESSES,
      Permission.VIEW_REPORTS,
    ]),

    // USER has basic permissions
    [Role.USER]: new Set([
      Permission.READ_USER,
      Permission.READ_ORG,
      Permission.READ_PART,
      Permission.LIST_PARTS,
      Permission.EXPORT_PARTS,
      Permission.READ_BUSINESS,
      Permission.LIST_BUSINESSES,
      Permission.VIEW_REPORTS,
    ]),
  };

  private initializeRolePermissions(): void {
    logger.debug('Initializing RBAC role-permissions mapping');
  }

  /**
   * Check if user has a specific permission
   */
  async hasPermission(userId: string, permission: Permission, organizationId?: string): Promise<boolean> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          roles: true,
        },
      });

      if (!user) {
        logger.warn('User not found for permission check', { userId });
        return false;
      }

      // SUPER_ADMIN can do everything
      if (user.roles.some(role => role.name === Role.SUPER_ADMIN)) {
        return true;
      }

      // Check organization context if provided
      if (organizationId && user.organizationId !== organizationId) {
        // Users can only access their own organization
        logger.warn('User not in organization', { userId, userOrgId: user.organizationId, requestedOrgId: organizationId });
        return false;
      }

      // Get user's permissions from roles
      const userPermissions = await this.getUserPermissions(userId);
      const hasPermission = userPermissions.has(permission);

      logger.debug('Permission check completed', {
        userId,
        permission,
        hasPermission,
      });

      return hasPermission;
    } catch (error) {
      logger.error('Permission check failed', { userId, permission, error: error.message });
      return false;
    }
  }

  /**
   * Get all permissions for a user
   */
  async getUserPermissions(userId: string): Promise<Set<Permission>> {
    // Check cache first
    const cached = this.permissionCache.get(userId);
    if (cached) {
      return cached;
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          roles: true,
        },
      });

      if (!user) {
        return new Set();
      }

      // Aggregate permissions from all roles
      const userPermissions = new Set<Permission>();

      for (const role of user.roles) {
        if (this.rolePermissions[role.name as Role]) {
          // Add all permissions from this role
          this.rolePermissions[role.name as Role].forEach(perm => userPermissions.add(perm));
        }
      }

      // Add any custom permissions stored in role record
      for (const role of user.roles) {
        if (role.permissions && Array.isArray(role.permissions)) {
          role.permissions.forEach(perm => userPermissions.add(perm as Permission));
        }
      }

      // Cache the result
      this.permissionCache.set(userId, userPermissions);

      logger.debug('User permissions calculated and cached', { userId, permissionCount: userPermissions.size });

      return userPermissions;
    } catch (error) {
      logger.error('Failed to get user permissions', { userId, error: error.message });
      return new Set();
    }
  }

  /**
   * Check if user can access a specific resource
   */
  async canAccessResource(userId: string, resourceId: string, resourceType: string): Promise<boolean> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          organizationId: true,
          roles: {
            select: {
              name: true,
            },
          },
        },
      });

      if (!user) {
        return false;
      }

      // SUPER_ADMIN can access everything
      if (user.roles.some(role => role.name === Role.SUPER_ADMIN)) {
        return true;
      }

      // Check resource organization ownership based on type
      let resourceOrgId: string | null = null;

      switch (resourceType) {
        case 'user':
        case 'User':
          resourceOrgId = await this.getResourceOrganizationId('user', resourceId);
          break;
        case 'part':
        case 'Part':
          resourceOrgId = await this.getResourceOrganizationId('part', resourceId);
          break;
        case 'business':
        case 'Business':
          resourceOrgId = await this.getResourceOrganizationId('business', resourceId);
          break;
        case 'organization':
        case 'Organization':
          resourceOrgId = resourceId;
          break;
        default:
          logger.warn('Unknown resource type for access check', { resourceType, resourceId });
          return false;
      }

      if (!resourceOrgId) {
        logger.warn('Resource not found', { resourceType, resourceId });
        return false;
      }

      // Users can access resources in their own organization
      return user.organizationId === resourceOrgId;
    } catch (error) {
      logger.error('Resource access check failed', { userId, resourceId, resourceType, error: error.message });
      return false;
    }
  }

  /**
   * Get organization ID for a resource
   */
  private async getResourceOrganizationId(
    resourceType: 'user' | 'part' | 'business',
    resourceId: string
  ): Promise<string | null> {
    try {
      switch (resourceType) {
        case 'user':
          const user = await prisma.user.findUnique({
            where: { id: resourceId },
            select: { organizationId: true },
          });
          return user?.organizationId || null;

        case 'part':
          const part = await prisma.part.findUnique({
            where: { id: resourceId },
            select: { organizationId: true },
          });
          return part?.organizationId || null;

        case 'business':
          const business = await prisma.business.findUnique({
            where: { id: resourceId },
            select: { organizationId: true },
          });
          return business?.organizationId || null;

        default:
          return null;
      }
    } catch (error) {
      logger.error('Failed to get resource organization', { resourceType, resourceId, error: error.message });
      return null;
    }
  }

  /**
   * Get organization members
   */
  async getOrganizationMembers(organizationId: string): Promise<Array<{
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    roles: string[];
  }>> {
    try {
      const members = await prisma.user.findMany({
        where: {
          organizationId,
          isActive: true,
        },
        include: {
          roles: {
            select: {
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return members.map(member => ({
        id: member.id,
        email: member.email,
        firstName: member.firstName,
        lastName: member.lastName,
        roles: member.roles.map(role => role.name),
      }));
    } catch (error) {
      logger.error('Failed to get organization members', { organizationId, error: error.message });
      return [];
    }
  }

  /**
   * Get all roles
   */
  async getAllRoles(): Promise<Array<{
    id: string;
    name: string;
    description: string | null;
    permissions: string[];
  }>> {
    try {
      const roles = await prisma.role.findMany({
        orderBy: {
          name: 'asc',
        },
      });

      return roles.map(role => ({
        id: role.id,
        name: role.name,
        description: role.description,
        permissions: role.permissions || [],
      }));
    } catch (error) {
      logger.error('Failed to get roles', { error: error.message });
      return [];
    }
  }

  /**
   * Invalidate user permission cache
   */
  invalidateUserCache(userId: string): void {
    this.permissionCache.delete(userId);
    logger.debug('User permission cache invalidated', { userId });
  }

  /**
   * Invalidate all permission caches
   */
  invalidateAllCaches(): void {
    this.permissionCache.clear();
    logger.debug('All permission caches invalidated');
  }
}
