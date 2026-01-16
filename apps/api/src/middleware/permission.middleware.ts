import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { RbacService } from '../services/rbac.service';
import { SecurityAuditService } from '../services/security-audit.service';
import { Permission } from '../types/auth.types';
import { logger } from '../utils/logger';
import { AuthMiddleware, AuthenticatedRequest } from './auth.middleware';

export class PermissionMiddleware {
  private static instance: PermissionMiddleware;
  private rbacService: RbacService;
  private auditService: SecurityAuditService;

  private constructor() {
    this.rbacService = RbacService.getInstance();
    this.auditService = SecurityAuditService.getInstance();
  }

  public static getInstance(): PermissionMiddleware {
    if (!PermissionMiddleware.instance) {
      PermissionMiddleware.instance = new PermissionMiddleware();
    }
    return PermissionMiddleware.instance;
  }

  /**
   * Create middleware that requires specific permission
   */
  requirePermission(permission: Permission) {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        // Must be authenticated first
        if (!req.user) {
          res.status(StatusCodes.UNAUTHORIZED).json({
            error: 'Authentication required',
            message: 'You must be logged in to access this resource.',
          });
          return;
        }

        const userId = req.user.id;
        const resourceId = req.params.id;

        // Check if user has the required permission
        const hasPermission = await this.rbacService.hasPermission(
          userId,
          permission,
          req.user.organizationId
        );

        if (!hasPermission) {
          logger.warn('Permission denied', {
            userId,
            permission,
            resourceId,
          });

          // Log authorization denial
          await this.auditService.logAuthorization(
            userId,
            req.path.split('/')[3] || 'unknown',
            resourceId,
            'denied',
            permission,
            req.ip,
            req.get('user-agent'),
            'Insufficient permissions'
          );

          res.status(StatusCodes.FORBIDDEN).json({
            error: 'Permission denied',
            message: `You do not have the required permission: ${permission}`,
          });
          return;
        }

        // Check resource access (if resourceId provided)
        if (resourceId) {
          const resourceType = this.extractResourceType(req.path);
          if (resourceType) {
            const canAccess = await this.rbacService.canAccessResource(
              userId,
              resourceId,
              resourceType
            );

            if (!canAccess) {
              logger.warn('Resource access denied', {
                userId,
                resourceType,
                resourceId,
              });

              await this.auditService.logAuthorization(
                userId,
                resourceType,
                resourceId,
                'denied',
                permission,
                req.ip,
                req.get('user-agent'),
                'User not in same organization'
              );

              res.status(StatusCodes.FORBIDDEN).json({
                error: 'Access denied',
                message: 'You do not have access to this resource',
              });
              return;
            }
          }
        }

        logger.debug('Permission granted', {
          userId,
          permission,
          resourceId,
        });

        // Log successful authorization
        await this.auditService.logAuthorization(
          userId,
          req.path.split('/')[3] || 'unknown',
          resourceId,
          'granted',
          permission,
          req.ip,
          req.get('user-agent')
        );

        next();
      } catch (error) {
        logger.error('Permission check failed', {
          userId: req.user?.id,
          permission,
          error: error.message,
        });

        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          error: 'Permission check failed',
          message: 'An error occurred while checking permissions',
        });
      }
    };
  }

  /**
   * Require any of multiple permissions
   */
  requireAnyPermission(permissions: Permission[]) {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          res.status(StatusCodes.UNAUTHORIZED).json({
            error: 'Authentication required',
            message: 'You must be logged in to access this resource.',
          });
          return;
        }

        const userId = req.user.id;

        // Check if user has any of the required permissions
        let hasAnyPermission = false;
        let grantedPermission: Permission | null = null;

        for (const permission of permissions) {
          if (await this.rbacService.hasPermission(userId, permission, req.user.organizationId)) {
            hasAnyPermission = true;
            grantedPermission = permission;
            break;
          }
        }

        if (!hasAnyPermission) {
          logger.warn('Permission denied (any permission required)', {
            userId,
            permissions: permissions.join(', '),
          });

          await this.auditService.logAuthorization(
            userId,
            req.path.split('/')[3] || 'unknown',
            req.params.id,
            'denied',
            permissions.join(','),
            req.ip,
            req.get('user-agent'),
            `Requires one of: ${permissions.join(', ')}`
          );

          res.status(StatusCodes.FORBIDDEN).json({
            error: 'Permission denied',
            message: `You do not have any of the required permissions: ${permissions.join(', ')}`,
          });
          return;
        }

        logger.debug('Permission granted (any permission)', {
          userId,
          grantedPermission,
        });

        await this.auditService.logAuthorization(
          userId,
          req.path.split('/')[3] || 'unknown',
          req.params.id,
          'granted',
          grantedPermission!,
          req.ip,
          req.get('user-agent')
        );

        next();
      } catch (error) {
        logger.error('Permission check failed', {
          userId: req.user?.id,
          permissions: permissions.join(', '),
          error: error.message,
        });

        res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
          error: 'Permission check failed',
          message: 'An error occurred while checking permissions',
        });
      }
    };
  }

  /**
   * Require super admin permission
   */
  requireSuperAdmin() {
    return this.requireAnyPermission([
      Permission.CREATE_ORG,
      Permission.DELETE_ORG,
      Permission.LIST_ORGS,
    ]);
  }

  /**
   * Extract resource type from URL path
   */
  private extractResourceType(path: string): string | null {
    const parts = path.split('/').filter(Boolean);
    
    // API paths are like: /api/v1/users, /api/v1/parts, etc.
    if (parts.length >= 3) {
      return parts[2]; // The resource type after /api/v1/
    }

    return null;
  }

  /**
   * Optional permission check - logs but doesn't block
   */
  logPermissionCheck(permission: Permission) {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (req.user) {
          const hasPermission = await this.rbacService.hasPermission(
            req.user.id,
            permission,
            req.user.organizationId
          );

          logger.debug('Permission check (log only)', {
            userId: req.user.id,
            permission,
            hasPermission,
          });
        }
        next();
      } catch (error) {
        logger.debug('Permission check failed (log only)', {
          userId: req.user?.id,
          permission,
          error: error.message,
        });
        next();
      }
    };
  }
}

// Export singleton instance
export const permissionMiddleware = PermissionMiddleware.getInstance();
