import { UserRole } from './auth.types';

export type Permission = string;

export enum PermissionAction {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  MANAGE = 'manage',
}

export enum Resource {
  USERS = 'users',
  INVENTORY = 'inventory',
  ORDERS = 'orders',
  ANALYTICS = 'analytics',
  SETTINGS = 'settings',
  AUDIT_LOGS = 'audit_logs',
  PAYMENTS = 'payments',
}

export interface RolePermissions {
  role: UserRole;
  permissions: Permission[];
}

export interface PermissionCheckResult {
  granted: boolean;
  reason?: string;
}

export interface AuditLogEntry {
  id: string;
  eventType: AuditEventType;
  userId?: string;
  userEmail?: string;
  userRole?: UserRole;
  ipAddress?: string;
  userAgent?: string;
  resource?: string;
  resourceId?: string;
  action?: string;
  details?: Record<string, any>;
  success: boolean;
  errorMessage?: string;
  timestamp: Date;
}

export enum AuditEventType {
  USER_LOGIN = 'user_login',
  USER_LOGOUT = 'user_logout',
  USER_REGISTRATION = 'user_registration',
  PASSWORD_CHANGED = 'password_changed',
  PASSWORD_RESET_REQUESTED = 'password_reset_requested',
  PASSWORD_RESET_COMPLETED = 'password_reset_completed',
  EMAIL_VERIFIED = 'email_verified',
  ROLE_ASSIGNED = 'role_assigned',
  PERMISSION_CHANGED = 'permission_changed',
  API_ACCESS_DENIED = 'api_access_denied',
  SUSPICIOUS_ACTIVITY = 'suspicious_activity',
  ADMIN_ACTION = 'admin_action',
  TOKEN_REFRESH = 'token_refresh',
  ACCOUNT_ACTIVATED = 'account_activated',
  ACCOUNT_DEACTIVATED = 'account_deactivated',
}
