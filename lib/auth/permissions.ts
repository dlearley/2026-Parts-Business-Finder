import { UserRole } from '@/types/auth/auth.types';
import { Permission, PermissionAction, Resource, RolePermissions, PermissionCheckResult } from '@/types/auth/permissions.types';

const PERMISSIONS = {
  // User management
  CREATE_USER: 'users:create',
  READ_USER: 'users:read',
  UPDATE_USER: 'users:update',
  DELETE_USER: 'users:delete',
  MANAGE_USERS: 'users:manage',

  // Inventory management
  CREATE_INVENTORY: 'inventory:create',
  READ_INVENTORY: 'inventory:read',
  UPDATE_INVENTORY: 'inventory:update',
  DELETE_INVENTORY: 'inventory:delete',
  MANAGE_INVENTORY: 'inventory:manage',

  // Orders
  CREATE_ORDER: 'orders:create',
  READ_ORDER: 'orders:read',
  UPDATE_ORDER: 'orders:update',
  DELETE_ORDER: 'orders:delete',
  MANAGE_ORDERS: 'orders:manage',

  // Analytics
  READ_ANALYTICS: 'analytics:read',
  MANAGE_ANALYTICS: 'analytics:manage',

  // Settings
  READ_SETTINGS: 'settings:read',
  UPDATE_SETTINGS: 'settings:update',
  MANAGE_SETTINGS: 'settings:manage',

  // Audit logs
  READ_AUDIT_LOGS: 'audit_logs:read',
  MANAGE_AUDIT_LOGS: 'audit_logs:manage',

  // Payments
  PROCESS_PAYMENT: 'payments:process',
  READ_PAYMENTS: 'payments:read',
  MANAGE_PAYMENTS: 'payments:manage',
} as const;

const ROLE_PERMISSIONS_MAP: Record<UserRole, Permission[]> = {
  admin: [
    PERMISSIONS.CREATE_USER,
    PERMISSIONS.READ_USER,
    PERMISSIONS.UPDATE_USER,
    PERMISSIONS.DELETE_USER,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.CREATE_INVENTORY,
    PERMISSIONS.READ_INVENTORY,
    PERMISSIONS.UPDATE_INVENTORY,
    PERMISSIONS.DELETE_INVENTORY,
    PERMISSIONS.MANAGE_INVENTORY,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.READ_ORDER,
    PERMISSIONS.UPDATE_ORDER,
    PERMISSIONS.DELETE_ORDER,
    PERMISSIONS.MANAGE_ORDERS,
    PERMISSIONS.READ_ANALYTICS,
    PERMISSIONS.MANAGE_ANALYTICS,
    PERMISSIONS.READ_SETTINGS,
    PERMISSIONS.UPDATE_SETTINGS,
    PERMISSIONS.MANAGE_SETTINGS,
    PERMISSIONS.READ_AUDIT_LOGS,
    PERMISSIONS.MANAGE_AUDIT_LOGS,
    PERMISSIONS.PROCESS_PAYMENT,
    PERMISSIONS.READ_PAYMENTS,
    PERMISSIONS.MANAGE_PAYMENTS,
  ],
  dealer: [
    PERMISSIONS.CREATE_INVENTORY,
    PERMISSIONS.READ_INVENTORY,
    PERMISSIONS.UPDATE_INVENTORY,
    PERMISSIONS.DELETE_INVENTORY,
    PERMISSIONS.MANAGE_INVENTORY,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.READ_ORDER,
    PERMISSIONS.UPDATE_ORDER,
    PERMISSIONS.READ_ANALYTICS,
    PERMISSIONS.READ_PAYMENTS,
  ],
  customer: [
    PERMISSIONS.READ_INVENTORY,
    PERMISSIONS.CREATE_ORDER,
    PERMISSIONS.READ_ORDER,
  ],
};

export class PermissionsService {
  static hasPermission(role: UserRole, permission: Permission): boolean {
    const rolePermissions = ROLE_PERMISSIONS_MAP[role] || [];
    return rolePermissions.includes(permission);
  }

  static hasAnyPermission(role: UserRole, permissions: Permission[]): boolean {
    return permissions.some((permission) => PermissionsService.hasPermission(role, permission));
  }

  static hasAllPermissions(role: UserRole, permissions: Permission[]): boolean {
    return permissions.every((permission) => PermissionsService.hasPermission(role, permission));
  }

  static canPerformAction(role: UserRole, resource: Resource, action: PermissionAction): boolean {
    const permission = `${resource}:${action}` as Permission;
    return PermissionsService.hasPermission(role, permission);
  }

  static getPermissionsByRole(role: UserRole): Permission[] {
    return ROLE_PERMISSIONS_MAP[role] || [];
  }

  static getAllPermissions(): Permission[] {
    return Object.values(PERMISSIONS);
  }

  static getRolePermissions(): RolePermissions[] {
    return Object.entries(ROLE_PERMISSIONS_MAP).map(([role, permissions]) => ({
      role: role as UserRole,
      permissions,
    }));
  }

  static checkPermission(role: UserRole, permission: Permission): PermissionCheckResult {
    const granted = PermissionsService.hasPermission(role, permission);
    return {
      granted,
      reason: granted ? undefined : `Role '${role}' does not have permission '${permission}'`,
    };
  }

  static checkAnyPermission(role: UserRole, permissions: Permission[]): PermissionCheckResult {
    const granted = PermissionsService.hasAnyPermission(role, permissions);
    return {
      granted,
      reason: granted ? undefined : `Role '${role}' does not have any of the required permissions`,
    };
  }

  static checkActionPermission(role: UserRole, resource: Resource, action: PermissionAction): PermissionCheckResult {
    const granted = PermissionsService.canPerformAction(role, resource, action);
    return {
      granted,
      reason: granted ? undefined : `Role '${role}' cannot perform '${action}' on '${resource}'`,
    };
  }

  static requirePermission(role: UserRole, permission: Permission): void {
    const result = PermissionsService.checkPermission(role, permission);
    if (!result.granted) {
      throw new Error(result.reason || 'Permission denied');
    }
  }

  static requireAnyPermission(role: UserRole, permissions: Permission[]): void {
    const result = PermissionsService.checkAnyPermission(role, permissions);
    if (!result.granted) {
      throw new Error(result.reason || 'Permission denied');
    }
  }

  static requireActionPermission(role: UserRole, resource: Resource, action: PermissionAction): void {
    const result = PermissionsService.checkActionPermission(role, resource, action);
    if (!result.granted) {
      throw new Error(result.reason || 'Permission denied');
    }
  }

  static isAdmin(role: UserRole): boolean {
    return role === 'admin';
  }

  static isDealer(role: UserRole): boolean {
    return role === 'dealer' || role === 'admin';
  }

  static isCustomer(role: UserRole): boolean {
    return true;
  }

  static canManageUsers(role: UserRole): boolean {
    return PermissionsService.hasPermission(role, PERMISSIONS.MANAGE_USERS);
  }

  static canAccessAuditLogs(role: UserRole): boolean {
    return PermissionsService.hasPermission(role, PERMISSIONS.READ_AUDIT_LOGS);
  }
}

export { PERMISSIONS };
export default PermissionsService;
