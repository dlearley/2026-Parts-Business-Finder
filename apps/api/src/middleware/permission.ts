import { Request, Response, NextFunction } from 'express';
import { rbacService } from '../services/rbac.service';
import { AuthenticatedRequest } from './auth';

export interface PermissionOptions {
  permission?: string;
  permissions?: string[];
  requireAll?: boolean;
  organizationField?: string;
}

/**
 * Permission middleware factory
 */
export function requirePermission(options: PermissionOptions) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
          requestId: req.id,
        });
        return;
      }

      let hasPermission = false;

      if (options.permission) {
        hasPermission = await rbacService.hasPermission(req.user, options.permission);
      } else if (options.permissions) {
        if (options.requireAll) {
          hasPermission = await rbacService.hasAllPermissions(req.user, options.permissions);
        } else {
          hasPermission = await rbacService.hasAnyPermission(req.user, options.permissions);
        }
      }

      if (!hasPermission) {
        res.status(403).json({
          success: false,
          message: 'Insufficient permissions',
          requestId: req.id,
        });
        return;
      }

      // Check organization access if specified
      if (options.organizationField) {
        const organizationId = (req.params as any)[options.organizationField] || 
                             (req.body as any)[options.organizationField];
        
        if (organizationId && !await rbacService.hasOrganizationAccess(req.user, organizationId)) {
          res.status(403).json({
            success: false,
            message: 'Access denied to this organization',
            requestId: req.id,
          });
          return;
        }
      }

      next();
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Permission check failed',
        requestId: req.id,
      });
    }
  };
}

/**
 * Admin middleware (requires admin role)
 */
export const requireAdmin = requirePermission({
  permission: 'admin',
});

/**
 * Manager middleware (requires manager role or admin)
 */
export const requireManager = requirePermission({
  permissions: ['admin', 'manager'],
});

/**
 * User read permission
 */
export const requireUserRead = requirePermission({
  permission: 'user.read',
});

/**
 * User write permission
 */
export const requireUserWrite = requirePermission({
  permission: 'user.write',
});

/**
 * Organization read permission
 */
export const requireOrganizationRead = requirePermission({
  permission: 'organization.read',
});

/**
 * Organization write permission
 */
export const requireOrganizationWrite = requirePermission({
  permission: 'organization.write',
});

/**
 * Parts read permission
 */
export const requirePartsRead = requirePermission({
  permission: 'parts.read',
});

/**
 * Parts write permission
 */
export const requirePartsWrite = requirePermission({
  permission: 'parts.write',
});

/**
 * Business read permission
 */
export const requireBusinessRead = requirePermission({
  permission: 'business.read',
});

/**
 * Business write permission
 */
export const requireBusinessWrite = requirePermission({
  permission: 'business.write',
});