export enum Role {
  SUPER_ADMIN = 'super_admin',
  ORG_ADMIN = 'org_admin',
  MANAGER = 'manager',
  USER = 'user',
}

export enum Permission {
  // User management
  CREATE_USER = 'create_user',
  READ_USER = 'read_user',
  UPDATE_USER = 'update_user',
  DELETE_USER = 'delete_user',
  LIST_USERS = 'list_users',

  // Organization management
  CREATE_ORG = 'create_org',
  READ_ORG = 'read_org',
  UPDATE_ORG = 'update_org',
  DELETE_ORG = 'delete_org',
  LIST_ORGS = 'list_orgs',

  // Parts management
  CREATE_PART = 'create_part',
  READ_PART = 'read_part',
  UPDATE_PART = 'update_part',
  DELETE_PART = 'delete_part',
  LIST_PARTS = 'list_parts',
  EXPORT_PARTS = 'export_parts',

  // Business management
  CREATE_BUSINESS = 'create_business',
  READ_BUSINESS = 'read_business',
  UPDATE_BUSINESS = 'update_business',
  DELETE_BUSINESS = 'delete_business',
  LIST_BUSINESSES = 'list_businesses',

  // API Keys
  CREATE_API_KEY = 'create_api_key',
  REVOKE_API_KEY = 'revoke_api_key',
  LIST_API_KEYS = 'list_api_keys',

  // Reports & Analytics
  VIEW_REPORTS = 'view_reports',
  VIEW_AUDIT_LOGS = 'view_audit_logs',
}

export interface TokenPayload {
  sub: string; // User ID
  email: string;
  organizationId: string;
  roles: string[]; // Array of role names
  iat?: number; // Issued at
  exp?: number; // Expiration
  jti?: string; // JWT ID for blacklist tracking
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
  user: UserDTO;
}

export interface UserDTO {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  isEmailVerified: boolean;
  roles: string[];
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  organizationId: string;
  roles: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  organizationId: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CreateApiKeyRequest {
  name: string;
  scopes?: string[];
  expiresAt?: Date;
  rateLimitPerMinute?: number;
}

export interface ApiKeyDTO {
  id: string;
  name: string;
  keyPrefix: string;
  organizationId: string;
  createdBy: string;
  scopes: string[];
  lastUsedAt?: Date;
  expiresAt?: Date;
  isActive: boolean;
  createdAt: Date;
}

export interface SecurityAuditLogDTO {
  id: string;
  event: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  status: string;
  reason?: string;
  user?: UserDTO;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}
